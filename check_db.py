import sqlite3

connection = sqlite3.connect("smartq.db")
cursor = connection.cursor()

# Display database tables
cursor.execute("""
    SELECT name FROM sqlite_master
    WHERE type='table'
""")

tables = cursor.fetchall()

print("DATABASE TABLES:")
for table in tables:
    print(table[0])

# Display registered users
print("\nSAVED USERS:")
try:
    cursor.execute("SELECT * FROM user")
    for row in cursor.fetchall():
        print(row)
except sqlite3.Error as error:
    print(error)

# Display booked tokens
print("\nSAVED TOKENS:")
try:
    cursor.execute("SELECT * FROM token")
    for row in cursor.fetchall():
        print(row)
except sqlite3.Error as error:
    print(error)

connection.close()