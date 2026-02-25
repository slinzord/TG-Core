import pyodbc
import pandas as pd

DSN_NAME = "Databricks"

QUERY = """
SELECT 1 as teste
"""

try:
    conn = pyodbc.connect(f"DSN=DatabricksTrinus", autocommit=True, timeout=60)
    df = pd.read_sql(QUERY, conn)
    conn.close()

    print("Conexão OK ✅")
    print(df)

except Exception as e:
    print("Erro na conexão ❌")
    print(e)
