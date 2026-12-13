"""Local deterministic volunteer fixtures. Never resets a credential or updates a row."""
from contextlib import closing
from datetime import timedelta
from getpass import getpass
import secrets
from app.db.numeric_ids import allocate_account
from app.security.auth import password_hash
from app.db.connection import connect
from app.core.clock import turin_today

TITLES=("Collecte alimentaire","Tri des produits","Aide à la distribution")
POINTS=(("Centro","Torino Centro"),("Lingotto","Pôle de Lingotto"),("San Salvario","Maison San Salvario"))


def seed(db,password,day=None):
    if len(password)<12: raise ValueError("Use a demo-only password of at least 12 characters.")
    day=day or turin_today()
    with db:
        db.execute("BEGIN IMMEDIATE")
        def fixture(kind,label,table,column):
            row=db.execute("SELECT entity_id FROM fixture_keys WHERE kind=? AND label=?",(kind,label)).fetchone()
            if row: return row[0]
            key=allocate_account(db) if kind=="accounts" else db.execute(f"SELECT coalesce(max({column}),0)+1 FROM {table}").fetchone()[0]
            db.execute("INSERT INTO fixture_keys VALUES(?,?,?)",(kind,label,key))
            return key
        accounts={}
        points={}
        for i,name in enumerate(("Camille Démo","Noé Démo","Validation Démo"),1):
            uid=accounts[i]=fixture("accounts",f"fixture-vd-account-{i}","accounts","id")
            email=f"demo.volunteer.{i}@example.test"
            role="volunteer" if i<3 else "coordinator"
            row=db.execute("SELECT email,role FROM accounts WHERE id=?",(uid,)).fetchone()
            if row and tuple(row)!=(email,role): raise ValueError("Fixture ID already in use")
            if not row:
                salt=secrets.token_bytes(16)
                db.execute("INSERT INTO accounts(id,email,name,role,salt,password_hash,active) VALUES(?,?,?,?,?,?,?)",
                    (uid,email,name,role,salt,password_hash(password if i<3 else secrets.token_urlsafe(40),salt),int(i<3)))
            if i<3: db.execute("INSERT OR IGNORE INTO volontari(id_volontario) VALUES(?)",(uid,))
        for i,(district,name) in enumerate(POINTS):
            points[i]=fixture("point",f"fixture-vd-point-{i}","punti_ritiro","id_punto")
            db.execute("INSERT OR IGNORE INTO punti_ritiro(id_punto,nome,quartiere) VALUES(?,?,?)",(points[i],name,district))
        for owner in (1,2,0):
            uid=accounts.get(owner)
            states=("COPERTO","COPERTO","COPERTO","COMPLETATO","ANNULLATO") if owner else ("SCOPERTO",)*3
            for i,state in enumerate(states):
                when=day+timedelta(days=(2+i*2 if i<3 else -i))
                label=f"fixture-vd-{when}-{owner}-{i}"
                slot=("09:00–12:00","14:00–17:00","10:00–13:00")[i%3]
                if db.execute("SELECT 1 FROM fixture_keys WHERE kind=\'shift\' AND label=?",(label,)).fetchone(): continue
                if state in ("COPERTO","COMPLETATO") and db.execute("SELECT 1 FROM turni WHERE id_volontario=? AND data_turno=? AND fascia_oraria=?",(uid,when.isoformat(),slot)).fetchone(): continue
                key=fixture("shift",label,"turni","id_turno")
                db.execute("""INSERT INTO turni(id_turno,id_punto,id_volontario,data_turno,fascia_oraria,ore_durata,mansione,stato)
                    VALUES(?,?,?,?,?,3,?,?)""",(key,points[i%3],uid if state in ("COPERTO","COMPLETATO") else None,
                    when.isoformat(),slot,TITLES[i%3],state))
                if owner:
                    kind={"COPERTO":"confirmed","COMPLETATO":"completed","ANNULLATO":"cancelled"}[state]
                    db.execute("INSERT INTO volunteer_events VALUES(?,?,?,?,?)",(None,uid,key,kind,
                        min(day,when).isoformat()+" 00:00:00"))
                if state=="COMPLETATO":
                    db.execute("INSERT INTO volunteer_attendance(shift_id,hours,verified_by) VALUES(?,3,?)",(key,accounts[3]))


if __name__=="__main__":
    with closing(connect()) as db: seed(db,getpass("Demo volunteer password: "))
    print("Volunteer fixtures ready.")
