"""Legacy single-product contract and atomic batch adapter."""
from app.shared import notifications
from contextlib import closing
from datetime import date
from hashlib import sha256
from typing import Annotated, Literal, get_args
from uuid import UUID
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,ConfigDict,Field,field_validator,model_validator
from app.security.rbac import require_permission

Category=Literal["Prodotti da Forno","Latticini e Formaggi","Frutta e Verdura","Scatolame e Legumi","Pasta e Cereali","Beni Prima Necessità (Igiene)","Prodotti Infanzia"]
Storage=Literal["Alta (Fresco)","Immediata","Lunga Conservazione","Media Conservazione","Non Deperibile"]
Unit=Literal["kg","L","pcs"]
Amount=Annotated[float,Field(gt=0,le=1e9,allow_inf_nan=False,strict=True)]

class Offer(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True,extra="forbid")
    categoria:Category
    deperibilita:Storage
    descrizione_prodotto:Annotated[str,Field(min_length=1,max_length=250)]
    quantita_kg:Annotated[float,Field(gt=0,allow_inf_nan=False,strict=True)]
    data_scadenza:date

    @field_validator("data_scadenza",mode="before")
    @classmethod
    def calendar_date(cls,v):
        if not isinstance(v,str) or len(v)!=10 or v[4:5]!="-" or v[7:8]!="-":
            raise ValueError("Expected YYYY-MM-DD")
        return v

class Item(Offer):
    quantity:Amount
    unit:Unit
    quantita_kg:Amount

    @model_validator(mode="after")
    def consistent_amount(self):
        if self.unit=="kg" and self.quantity!=self.quantita_kg:
            raise ValueError("Weight must match kilograms")
        if self.unit=="pcs" and not self.quantity.is_integer():
            raise ValueError("Pieces must be whole")
        return self

class Batch(BaseModel):
    model_config=ConfigDict(extra="forbid",str_strip_whitespace=True)
    request_id:UUID
    items:list[Item]=Field(min_length=1,max_length=30)
    notes:str=Field(default="",max_length=500)

def install(db):
    db.execute("""CREATE TABLE IF NOT EXISTS donation_batches(id INTEGER PRIMARY KEY,
        donor_id INTEGER NOT NULL REFERENCES donatori(id_donatore), request_id TEXT NOT NULL,
        fingerprint TEXT NOT NULL, notes TEXT NOT NULL, UNIQUE(donor_id,request_id))""")
    db.execute("""CREATE TABLE IF NOT EXISTS donation_batch_items(donation_id INTEGER PRIMARY KEY REFERENCES donazioni(id_donazione),
        batch_id INTEGER NOT NULL REFERENCES donation_batches(id), quantity REAL NOT NULL CHECK(quantity>0),
        unit TEXT NOT NULL CHECK(unit IN ('kg','L','pcs')))""")

def insert_item(db,uid,item):
    return db.execute("""INSERT INTO donazioni(id_donatore,categoria,deperibilita,descrizione_prodotto,quantita_kg,data_scadenza)
        VALUES(?,?,?,?,?,?)""",(uid,item.categoria,item.deperibilita,item.descrizione_prodotto,item.quantita_kg,item.data_scadenza.isoformat())).lastrowid

def ensure_donor(db,account):
    db.execute("INSERT OR IGNORE INTO donatori(id_donatore,nome_donatore) VALUES (?,?)",(account["id"],account["name"]))

def routes(connect,current):
    router=APIRouter(prefix="/api/v1/donazioni")
    @router.get("/catalog")
    def catalog(account=Depends(current)):
        require_permission(account,"donations.create")
        return {"categories":get_args(Category),"storage":get_args(Storage),"units":get_args(Unit)}

    @router.post("/batch",status_code=201)
    def submit(batch:Batch,account=Depends(current)):
        require_permission(account,"donations.create")
        uid=account["id"]
        fingerprint=sha256(batch.model_dump_json(exclude={"request_id"}).encode()).hexdigest()
        with closing(connect()) as db,db:
            db.execute("BEGIN IMMEDIATE")
            ensure_donor(db,account)
            prior=db.execute("SELECT id,fingerprint FROM donation_batches WHERE donor_id=? AND request_id=?",(uid,str(batch.request_id))).fetchone()
            if prior:
                if fingerprint!=prior["fingerprint"]: raise HTTPException(409,"Cet envoi a déjà été traité avec un contenu différent.")
                key=prior["id"]
            else:
                key=db.execute("INSERT INTO donation_batches(donor_id,request_id,fingerprint,notes) VALUES(?,?,?,?)",(uid,str(batch.request_id),fingerprint,batch.notes)).lastrowid
                created=[]
                for item in batch.items:
                    offer_id=insert_item(db,uid,item)
                    created.append(offer_id)
                    db.execute("INSERT INTO donation_batch_items VALUES(?,?,?,?)",(offer_id,key,item.quantity,item.unit))
                notifications.offers_submitted(db,uid,created,uid)
            ids=[r[0] for r in db.execute("SELECT donation_id FROM donation_batch_items WHERE batch_id=? ORDER BY donation_id",(key,))]
            return {"batch_id":key,"donation_ids":ids}
    return router
