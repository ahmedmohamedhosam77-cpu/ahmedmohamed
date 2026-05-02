from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from flask_bcrypt import Bcrypt

db = SQLAlchemy()
bcrypt = Bcrypt()

class Doctor(db.Model):
    __tablename__ = 'doctors'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(200), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    lectures = db.relationship('Lecture', backref='doctor', lazy=True, cascade='all, delete-orphan')
    
    def set_password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    
    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Student(db.Model):
    __tablename__ = 'students'
    
    id = db.Column(db.String(20), primary_key=True)
    name = db.Column(db.String(100), nullable=True)
    password_hash = db.Column(db.String(200), nullable=False)
    group = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    attendance_records = db.relationship('AttendanceRecord', backref='student', lazy=True)
    
    def set_password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    
    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'group': self.group,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Lecture(db.Model):
    __tablename__ = 'lectures'
    
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.Integer, unique=True, nullable=False)
    name = db.Column(db.String(200), nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey('doctors.id'), nullable=False)
    
    duration_hours = db.Column(db.Integer, default=0)
    duration_minutes = db.Column(db.Integer, default=0)
    
    location_lat = db.Column(db.Float, nullable=False)
    location_lng = db.Column(db.Float, nullable=False)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    attendance_records = db.relationship('AttendanceRecord', backref='lecture', lazy=True, cascade='all, delete-orphan')
    
    @property
    def end_time(self):
        from datetime import timedelta
        total_minutes = self.duration_hours * 60 + self.duration_minutes
        return self.created_at + timedelta(minutes=total_minutes)
    
    @property
    def is_expired(self):
        return datetime.utcnow() > self.end_time
    
    def to_dict(self):
        return {
            'id': self.id,
            'code': self.code,
            'name': self.name,
            'doctor_id': self.doctor_id,
            'doctor_name': self.doctor.name if self.doctor else None,
            'duration': {
                'hours': self.duration_hours,
                'minutes': self.duration_minutes
            },
            'location': {
                'lat': self.location_lat,
                'lng': self.location_lng
            },
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'end_time': self.end_time.isoformat() if self.end_time else None,
            'is_active': self.is_active and not self.is_expired,
            'is_expired': self.is_expired
        }

class AttendanceRecord(db.Model):
    __tablename__ = 'attendance_records'
    
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.String(20), db.ForeignKey('students.id'), nullable=False)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False)
    student_name = db.Column(db.String(100), nullable=True)
    student_group = db.Column(db.String(20), nullable=True)
    time = db.Column(db.DateTime, default=datetime.utcnow)
    is_late = db.Column(db.Boolean, default=False)
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'student_name': self.student_name,
            'student_group': self.student_group,
            'lecture_id': self.lecture_id,
            'lecture_name': self.lecture.name if self.lecture else None,
            'lecture_code': self.lecture.code if self.lecture else None,
            'time': self.time.isoformat() if self.time else None,
            'is_late': self.is_late,
            'status': 'Late' if self.is_late else 'Present'
        }