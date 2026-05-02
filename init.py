from flask import Flask, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config

def create_app(config_class=Config):
    app = Flask(__name__, 
                static_folder='static',
                template_folder='templates')
    app.config.from_object(config_class)
    
    from app.models import db, bcrypt
    db.init_app(app)
    bcrypt.init_app(app)
    CORS(app)
    jwt = JWTManager(app)
    
    from app.routes import auth_bp, doctor_bp, student_bp, attendance_bp
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(doctor_bp, url_prefix='/api/doctor')
    app.register_blueprint(student_bp, url_prefix='/api/student')
    app.register_blueprint(attendance_bp, url_prefix='/api/attendance')
    
    @app.route('/')
    def index():
        return send_from_directory(app.template_folder, 'index.html')
    
    @app.route('/doc')
    def doc_page():
        return send_from_directory(app.template_folder, 'doc.html')
    
    @app.route('/stu')
    def stu_page():
        return send_from_directory(app.template_folder, 'stu.html')
    
    @app.route('/at')
    def at_page():
        return send_from_directory(app.template_folder, 'at.html')
    
    @app.route('/su')
    def su_page():
        return send_from_directory(app.template_folder, 'su.html')
    
    with app.app_context():
        db.create_all()
    
    return app