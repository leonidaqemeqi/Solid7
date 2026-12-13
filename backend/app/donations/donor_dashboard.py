from contextlib import closing
from fastapi import APIRouter,Depends,Response
from app.security.auth import require_role
from app.security.rbac import require_permission

def routes(connect,current):
    router=APIRouter()
    @router.get("/api/v1/donor/needs")
    def needs(response:Response,account=Depends(current)):
        require_role(account,"donor")
        require_permission(account,"donations.read_own")
        response.headers["Cache-Control"]="private, no-store"
        with closing(connect()) as db:
            return [dict(row) for row in db.execute("""SELECT g.categoria category,p.nome point,
                g.quantita_disponibile_kg available,g.soglia_minima_kg target FROM giacenze g
                JOIN punti_ritiro p USING(id_punto) WHERE g.quantita_disponibile_kg<g.soglia_minima_kg
                ORDER BY (g.soglia_minima_kg-g.quantita_disponibile_kg) DESC,g.id_giacenza""")]
    return router
