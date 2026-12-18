import pymysql
from flask import current_app, g


def cursor():
    if "connection" not in g:
        g.connection = pymysql.connect(
            **current_app.config["DATABASE"], charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor, autocommit=True,
            connect_timeout=5, read_timeout=10,
        )
    return g.connection.cursor()


def close(_error):
    connection = g.pop("connection", None)
    if connection:
        connection.close()
