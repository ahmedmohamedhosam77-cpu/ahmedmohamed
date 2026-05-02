from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, AttendanceRecord, Lecture, Doctor, Student

attendance_bp = Blueprint('attendance', __name__)

@attendance_bp.route('/lecture/<int:lecture_id>', methods=['GET'])
@jwt_required()
def get_lecture_attendance(lecture_id):
    identity = get_jwt_identity()
    
    lecture = Lecture.query.get(lecture_id)
    if not lecture:
        return jsonify({'error': 'Lecture not found'}), 404
    
    if identity['type'] == 'doctor':
        doctor = Doctor.query.get(identity['id'])
        if not doctor or lecture.doctor_id != doctor.id:
            return jsonify({'error': 'Unauthorized'}), 401
    
    records = AttendanceRecord.query.filter_by(lecture_id=lecture_id).order_by(AttendanceRecord.time).all()
    return jsonify({
        'lecture': lecture.to_dict(),
        'attendance': [r.to_dict() for r in records],
        'total': len(records)
    })

@attendance_bp.route('/by-code/<int:code>', methods=['GET'])
def get_by_lecture_code(code):
    lecture = Lecture.query.filter_by(code=code).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found'}), 404
    
    records = AttendanceRecord.query.filter_by(lecture_id=lecture.id).order_by(AttendanceRecord.time).all()
    return jsonify({
        'lecture': lecture.to_dict(),
        'attendance': [r.to_dict() for r in records],
        'total': len(records)
    })

@attendance_bp.route('/summary/group/<group>', methods=['GET'])
@jwt_required()
def get_group_summary(group):
    students = Student.query.filter_by(group=group).all()
    student_ids = [s.id for s in students]
    
    records = AttendanceRecord.query.filter(AttendanceRecord.student_id.in_(student_ids)).all()
    
    lectures_dict = {}
    for record in records:
        lecture_name = record.lecture.name if record.lecture else 'Unknown'
        if lecture_name not in lectures_dict:
            lectures_dict[lecture_name] = {}
        
        if record.student_id not in lectures_dict[lecture_name]:
            lectures_dict[lecture_name][record.student_id] = 0
        lectures_dict[lecture_name][record.student_id] += 1
    
    summary = []
    for lecture_name, students_attendance in lectures_dict.items():
        summary.append({
            'lecture_name': lecture_name,
            'attendance_count': len(students_attendance),
            'students': [
                {
                    'student_id': sid,
                    'student_name': Student.query.get(sid).name if Student.query.get(sid) else sid,
                    'count': count
                }
                for sid, count in students_attendance.items()
            ]
        })
    
    return jsonify({
        'group': group,
        'total_students': len(students),
        'lectures': summary
    })

@attendance_bp.route('/groups', methods=['GET'])
@jwt_required()
def get_all_groups():
    groups = db.session.query(Student.group).distinct().all()
    groups_list = [g[0] for g in groups if g[0]]
    return jsonify({'groups': groups_list})

@attendance_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_stats():
    total_students = Student.query.count()
    total_lectures = Lecture.query.count()
    total_attendance = AttendanceRecord.query.count()
    groups_count = db.session.query(Student.group).distinct().count()
    
    return jsonify({
        'total_students': total_students,
        'total_lectures': total_lectures,
        'total_attendance': total_attendance,
        'total_groups': groups_count
    })