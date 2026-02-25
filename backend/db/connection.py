import pyodbc
import os


def get_connection():
    """
    Abre uma conexão com o Databricks via ODBC.
    O nome do DSN vem do arquivo .env (DATABRICKS_DSN).
    """
    dsn = os.getenv("DATABRICKS_DSN", "DatabricksTrinus")
    return pyodbc.connect(
        f"DSN={dsn}",
        autocommit=True,
        timeout=60
    )
