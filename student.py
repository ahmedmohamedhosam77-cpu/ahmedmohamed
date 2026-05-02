from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, Student, Lecture, AttendanceRecord
from datetime import datetime
import math

student_bp = Blueprint('student', __name__)

def get_current_student():
    identity = get_jwt_identity()
    if identity['type'] != 'student':
        return None
    return Student.query.get(identity['id'])

def calculate_distance(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

@student_bp.route('/attendance', methods=['POST'])
@jwt_required()
def submit_attendance():
    student = get_current_student()
    if not student:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    lecture_code = data.get('lecture_code')
    student_location = data.get('location')
    
    if not lecture_code:
        return jsonify({'error': 'Lecture code required'}), 400
    
    lecture = Lecture.query.filter_by(code=lecture_code, is_active=True).first()
    if not lecture:
        return jsonify({'error': 'Invalid or expired lecture code'}), 404
    
    if lecture.is_expired:
        lecture.is_active = False
        db.session.commit()
        return jsonify({'error': 'Lecture has ended'}), 400
    
    existing = AttendanceRecord.query.filter_by(student_id=student.id, lecture_id=lecture.id).first()
    if existing:
        return jsonify({'error': 'You already registered for this lecture'}), 400
    
    if student_location:
        distance = calculate_distance(
            student_location['lat'], student_location['lng'],
            lecture.location_lat, lecture.location_lng
        )
        MAX_DISTANCE = 150
        
        if distance > MAX_DISTANCE:
            return jsonify({'error': f'You are too far from lecture location ({distance:.0f}m > {MAX_DISTANCE}m)'}), 400
    
    lecture_start = lecture.created_at
    now = datetime.utcnow()
    late_threshold = 15 * 60
    is_late = (now - lecture_start).total_seconds() > late_threshold
    
    record = AttendanceRecord(
        student_id=student.id,
        lecture_id=lecture.id,
        student_name=data.get('name') or student.name,
        student_group=student.group,
        is_late=is_late
    )
    
    db.session.add(record)
    db.session.commit()
    
    return jsonify({
        'message': 'Attendance recorded successfully',
        'status': 'Late' if is_late else 'Present',
        'record': record.to_dict()
    }), 201

@student_bp.route('/attendance', methods=['GET'])
@jwt_required()
def get_attendance_history():
    student = get_current_student()
    if not student:
        return jsonify({'error': 'Unauthorized'}), 401
    
    records = AttendanceRecord.query.filter_by(student_id=student.id).order_by(AttendanceRecord.time.desc()).all()
    return jsonify({'attendance': [r.to_dict() for r in records]})

@student_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_profile():
    student = get_current_student()
    if not student:
        return jsonify({'error': 'Unauthorized'}), 401
    
    return jsonify({'student': student.to_dict()})

@student_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    student = get_current_student()
    if not student:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    if data.get('name'):
        student.name = data['name']
    if data.get('group'):
        student.group = data['group']
    
    db.session.commit()
    return jsonify({'message': 'Profile updated', 'student': student.to_dict()})