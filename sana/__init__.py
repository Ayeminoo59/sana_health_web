from datetime import timedelta
import secrets

from flask import Flask, jsonify, render_template, request, session
from werkzeug.exceptions import HTTPException
from pymysql import MySQLError

from . import db, api


def create_app(database, secret):
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=secret, DATABASE=database, MAX_CONTENT_LENGTH=24576,
        SESSION_COOKIE_NAME="sana_session", SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Strict", PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    )
    app.teardown_appcontext(db.close)
    app.register_blueprint(api.bp, url_prefix="/api")

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.before_request
    def protect():
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            token = session.get("csrf", "")
            if not token or not secrets.compare_digest(token.encode(), request.headers.get("X-CSRF-Token", "").encode()):
                return jsonify(error="expired"), 403
            if not request.is_json:
                return jsonify(error="invalid"), 415

    @app.after_request
    def headers(response):
        response.headers.update({
            "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
            "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
        })
        return response

    @app.errorhandler(HTTPException)
    def http_error(exc):
        return jsonify(error="invalid"), exc.code

    @app.errorhandler(MySQLError)
    def database_error(exc):
        app.logger.error("Database request failed (%s)", type(exc).__name__)
        return jsonify(error="database"), 503

    return app
