from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, Doctor, Lecture
import random

doctor_bp = Blueprint('doctor', __name__)

def get_current_doctor():
    identity = get_jwt_identity()
    if identity['type'] != 'doctor':
        return None
    return Doctor.query.get(identity['id'])

@doctor_bp.route('/lectures', methods=['POST'])
@jwt_required()
def create_lecture():
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    
    if not data.get('name'):
        return jsonify({'error': 'Lecture name required'}), 400
    
    if not data.get('location') or not data['location'].get('lat') or not data['location'].get('lng'):
        return jsonify({'error': 'Location required'}), 400
    
    while True:
        code = random.randint(100000, 999999)
        if not Lecture.query.filter_by(code=code).first():
            break
    
    lecture = Lecture(
        code=code,
        name=data['name'],
        doctor_id=doctor.id,
        duration_hours=data.get('duration', {}).get('hours', 0),
        duration_minutes=data.get('duration', {}).get('minutes', 0),
        location_lat=data['location']['lat'],
        location_lng=data['location']['lng']
    )
    
    db.session.add(lecture)
    db.session.commit()
    
    return jsonify({
        'message': 'Lecture created successfully',
        'lecture': lecture.to_dict()
    }), 201

@doctor_bp.route('/lectures/active', methods=['GET'])
@jwt_required()
def get_active_lecture():
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    active_lecture = Lecture.query.filter_by(doctor_id=doctor.id, is_active=True).first()
    
    if active_lecture and active_lecture.is_expired:
        active_lecture.is_active = False
        db.session.commit()
        active_lecture = None
    
    if not active_lecture:
        return jsonify({'lecture': None})
    
    return jsonify({'lecture': active_lecture.to_dict()})

@doctor_bp.route('/lectures/<int:lecture_id>/duration', methods=['PUT'])
@jwt_required()
def update_lecture_duration(lecture_id):
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    lecture = Lecture.query.get(lecture_id)
    if not lecture or lecture.doctor_id != doctor.id:
        return jsonify({'error': 'Lecture not found'}), 404
    
    data = request.get_json()
    lecture.duration_hours = data.get('hours', lecture.duration_hours)
    lecture.duration_minutes = data.get('minutes', lecture.duration_minutes)
    
    db.session.commit()
    return jsonify({'message': 'Duration updated', 'lecture': lecture.to_dict()})

@doctor_bp.route('/lectures/<int:lecture_id>/end', methods=['POST'])
@jwt_required()
def end_lecture(lecture_id):
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    lecture = Lecture.query.get(lecture_id)
    if not lecture or lecture.doctor_id != doctor.id:
        return jsonify({'error': 'Lecture not found'}), 404
    
    lecture.is_active = False
    db.session.commit()
    
    return jsonify({'message': 'Lecture ended successfully'})

@doctor_bp.route('/change-password', methods=['PUT'])
@jwt_required()
def change_password():
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    new_password = data.get('new_password')
    
    if not new_password:
        return jsonify({'error': 'New password required'}), 400
    
    doctor.set_password(new_password)
    db.session.commit()
    
    return jsonify({'message': 'Password changed successfully'})

@doctor_bp.route('/lectures', methods=['GET'])
@jwt_required()
def get_lectures():
    doctor = get_current_doctor()
    if not doctor:
        return jsonify({'error': 'Unauthorized'}), 401
    
    lectures = Lecture.query.filter_by(doctor_id=doctor.id).order_by(Lecture.created_at.desc()).all()
    return jsonify({'lectures': [l.to_dict() for l in lectures]})