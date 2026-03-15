import pyodbc
import os


def get_connection():
    """
    Abre uma conexão com o Databricks via ODBC.
    O nome do DSN vem do arquivo .env (DATABRICKS_DSN).
    """
    dsn = os.getenv("DATABRICKS_DSN", "DatabricksTrinus")
    conn = pyodbc.connect(
        f"DSN={dsn}",
        autocommit=True,
        timeout=60
    )
    conn.timeout = 120  # query timeout: 2 minutos máximo por query
    return conn
