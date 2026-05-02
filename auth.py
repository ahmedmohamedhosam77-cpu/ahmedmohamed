from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from app.models import db, Doctor, Student

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/doctor/register', methods=['POST'])
def doctor_register():
    data = request.get_json()
    
    if not data.get('email') or not data.get('password') or not data.get('name'):
        return jsonify({'error': 'Name, email and password required'}), 400
    
    if Doctor.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already exists'}), 400
    
    doctor = Doctor(name=data['name'], email=data['email'])
    doctor.set_password(data['password'])
    
    db.session.add(doctor)
    db.session.commit()
    
    access_token = create_access_token(identity={'type': 'doctor', 'id': doctor.id})
    return jsonify({
        'message': 'Doctor registered successfully',
        'access_token': access_token,
        'doctor': doctor.to_dict()
    }), 201

@auth_bp.route('/doctor/login', methods=['POST'])
def doctor_login():
    data = request.get_json()
    
    doctor = Doctor.query.filter_by(email=data.get('email')).first()
    if not doctor or not doctor.check_password(data.get('password')):
        return jsonify({'error': 'Invalid email or password'}), 401
    
    access_token = create_access_token(identity={'type': 'doctor', 'id': doctor.id})
    return jsonify({
        'message': 'Login successful',
        'access_token': access_token,
        'doctor': doctor.to_dict()
    })

@auth_bp.route('/student/register', methods=['POST'])
def student_register():
    data = request.get_json()
    student_id = data.get('student_id')
    
    if not student_id or not data.get('password') or not data.get('group'):
        return jsonify({'error': 'Student ID, password and group required'}), 400
    
    if Student.query.get(student_id):
        return jsonify({'error': 'Student ID already exists'}), 400
    
    student = Student(id=student_id, group=data['group'], name=data.get('name'))
    student.set_password(data['password'])
    
    db.session.add(student)
    db.session.commit()
    
    access_token = create_access_token(identity={'type': 'student', 'id': student.id})
    return jsonify({
        'message': 'Student registered successfully',
        'access_token': access_token,
        'student': student.to_dict()
    }), 201

@auth_bp.route('/student/login', methods=['POST'])
def student_login():
    data = request.get_json()
    student_id = data.get('student_id')
    
    student = Student.query.get(student_id)
    if not student or not student.check_password(data.get('password')):
        return jsonify({'error': 'Invalid student ID or password'}), 401
    
    access_token = create_access_token(identity={'type': 'student', 'id': student.id})
    return jsonify({
        'message': 'Login successful',
        'access_token': access_token,
        'student': student.to_dict()
    })

@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    identity = get_jwt_identity()
    
    if identity['type'] == 'doctor':
        doctor = Doctor.query.get(identity['id'])
        if not doctor:
            return jsonify({'error': 'Doctor not found'}), 404
        return jsonify({'type': 'doctor', 'user': doctor.to_dict()})
    else:
        student = Student.query.get(identity['id'])
        if not student:
            return jsonify({'error': 'Student not found'}), 404
        return jsonify({'type': 'student', 'user': student.to_dict()})