"""Migration 4. Rebuild related tables in one locked transaction, preserving data and triggers."""
import re

# These columns share a namespace even where the historical database omitted the FK.
DOMAINS = {
    "accounts": ("accounts.id","donatori.id_donatore","volontari.id_volontario"),
    "point": ("punti_ritiro.id_punto",), "shift": ("turni.id_turno",),
    "donation": ("donazioni.id_donazione",), "recipient": ("beneficiari.id_beneficiario_anonimo",),
    "stock": ("giacenze.id_giacenza",), "distribution": ("distribuzioni.id_distribuzione",),
    "email": ("email_donatori.id_email",), "message": ("messaggi_volontari.id_messaggio",),
    "note": ("note_operatori.id_nota",), "event": ("volunteer_events.id",),
    "role": ("roles.code",), "permission": ("permissions.code",),
}

def allocate_account(db):
    # The caller holds a write lock. Unregistered historic donors and volunteers also own IDs.
    return db.execute("""SELECT 1+max(n) FROM (SELECT coalesce(max(id),0) n FROM accounts
        UNION ALL SELECT coalesce(max(id_donatore),0) FROM donatori
        UNION ALL SELECT coalesce(max(id_volontario),0) FROM volontari
        UNION ALL SELECT coalesce(max(seq),0) FROM sqlite_sequence WHERE name='accounts')""").fetchone()[0]

def migrate(db):
    if db.in_transaction: raise RuntimeError("Migration requires its own transaction")
    db.execute("PRAGMA foreign_keys=OFF")
    try:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM auth_migrations WHERE version=4").fetchone():
            db.commit()
            return
        objects=list(db.execute("SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' AND sql IS NOT NULL ORDER BY rowid"))
        tables={name:sql for kind,name,sql in objects if kind=="table" and name!="auth_migrations"}
        mapping={}
        domain_of={}
        for domain,columns in DOMAINS.items():
            ids={}
            for path in columns:
                t,c=path.split(".")
                for (value,) in db.execute(f'SELECT "{c}" FROM "{t}" ORDER BY rowid'):
                    if value is None: raise ValueError(f"Missing identifier in {path}")
                    ids.setdefault(value,len(ids)+1)
                domain_of[path]=domain
            mapping[domain]=ids
        # Resolve all transitive FK references (e.g. actor -> account, donor_details -> profiles).
        edges=[(f"{t}.{r[3]}",f"{r[2]}.{r[4]}") for t in tables for r in db.execute(f'PRAGMA foreign_key_list("{t}")')]
        for _ in range(len(edges)+1):
            for src,dst in edges:
                if dst in domain_of: domain_of[src]=domain_of[dst]
        domain_of["audit_logs.actor_id"]="accounts"
        for kind,name,_ in objects:
            if kind in ("trigger","view"): db.execute(f'DROP {kind} "{name}"')
        fixture=[]
        for t,sql in tables.items():
            cols=[r[1] for r in db.execute(f'PRAGMA table_info("{t}")')]
            target=list(cols)
            ddl=sql.replace(f'CREATE TABLE {t}(',f'CREATE TABLE {t} (')
            ddl=re.sub(r'^CREATE TABLE\s+"?'+t+r'"?',f'CREATE TABLE "__num_{t}"',ddl)
            for c in cols:
                if f"{t}.{c}" in domain_of and not (t in ("roles","permissions") and c=="code"):
                    ddl=re.sub(r'\b'+c+r'\s+TEXT\b',c+' INTEGER',ddl,count=1,flags=re.I)
            if t in ("roles","permissions","sessions","coordinator_invites"):
                key="code" if t in ("roles","permissions") else "token"
                ddl=re.sub(r'\b'+key+r' TEXT PRIMARY KEY',f'id INTEGER PRIMARY KEY AUTOINCREMENT, {key} TEXT UNIQUE NOT NULL',ddl,flags=re.I)
                target=["id"]+target
            if t=="accounts": ddl=ddl.replace("id INTEGER PRIMARY KEY","id INTEGER PRIMARY KEY AUTOINCREMENT")
            if t in ("user_roles","role_permissions"):
                for src,dst in (("role","roles"),("permission","permissions")):
                    if src in cols:
                        ddl=re.sub(r'\b'+src+r'\b',src+'_id',ddl)
                        ddl=ddl.replace(dst+"(code)",dst+"(id)")
                        target[target.index(src)]=src+"_id"
            if t=="audit_logs": ddl=ddl.replace("target_id TEXT NOT NULL","target_id INTEGER NOT NULL").replace("actor_id INTEGER,","actor_id INTEGER REFERENCES accounts(id),")
            db.execute(ddl)
            for idx,row in enumerate(db.execute(f'SELECT * FROM "{t}" ORDER BY rowid'),1):
                old=dict(zip(cols,row))
                values=[]
                if target[0]=="id" and "id" not in cols: values.append(idx)
                for c,v in old.items():
                    dom=domain_of.get(f"{t}.{c}")
                    if t=="audit_logs" and c=="target_id":
                        dom="role" if old["action"]=="invitation.issue" else "accounts"
                    if dom and v is not None and not (t in ("roles","permissions") and c=="code"):
                        v=mapping[dom][v]
                    values.append(v)
                db.execute(f'INSERT INTO "__num_{t}" VALUES('+','.join('?' for _ in values)+')',values)
            if db.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]!=db.execute(f'SELECT COUNT(*) FROM "__num_{t}"').fetchone()[0]:
                raise ValueError("Row count mismatch: "+t)
        for t in tables: db.execute(f'DROP TABLE "{t}"')
        for t in tables: db.execute(f'ALTER TABLE "__num_{t}" RENAME TO "{t}"')
        for kind,name,sql in objects:
            if kind not in ("index","view","trigger"): continue
            if name=="account_role_insert": sql=sql.replace("VALUES(NEW.id,NEW.role)","SELECT NEW.id,id FROM roles WHERE code=NEW.role").replace("SELECT NEW.id,id FROM roles WHERE code=NEW.role","VALUES(NEW.id,(SELECT id FROM roles WHERE code=NEW.role))")
            if name=="mirror_role": sql=sql.replace("UPDATE OF role ON","UPDATE OF role_id ON").replace("role=NEW.role","role=(SELECT code FROM roles WHERE id=NEW.role_id)")
            if name=="protect_role_mirror": sql=sql.replace("SELECT role FROM user_roles","SELECT roles.code FROM user_roles JOIN roles ON roles.id=user_roles.role_id")
            db.execute(sql)
        db.execute("CREATE TABLE fixture_keys(kind TEXT NOT NULL, label TEXT NOT NULL, entity_id INTEGER NOT NULL, PRIMARY KEY(kind,label))")
        for domain in ("accounts","shift","point"):
            for key,number in mapping[domain].items():
                if str(key).startswith("fixture-vd-"):
                    db.execute("INSERT INTO fixture_keys VALUES(?,?,?)",(domain,key,number))
        if list(db.execute("PRAGMA foreign_key_check")): raise ValueError("Invalid references after conversion")
        db.execute("INSERT INTO auth_migrations VALUES(4)")
        db.commit()
    except BaseException:
        db.rollback()
        raise
    finally:
        db.execute("PRAGMA foreign_keys=ON")
