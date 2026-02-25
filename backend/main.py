import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from routers import dashboard

load_dotenv()

app = FastAPI(
    title="Dashboard TG Core",
    version="1.0.0",
    description="API do dashboard financeiro de carteira"
)

# CORS: define quem pode chamar a API
# Em desenvolvimento: apenas o React local (localhost:5173)
# Em produção: trocar pela URL real no arquivo .env
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registra as rotas do dashboard
app.include_router(dashboard.router)


@app.get("/")
def root():
    return {"status": "ok", "mensagem": "API Dashboard TG Core funcionando"}
