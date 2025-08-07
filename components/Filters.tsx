import React, {useEffect, useState} from 'react'
import {Col, Form, Row} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'

export const Filters = ({filters, setFilters}: {filters: any; setFilters: any}) => {
  const intl = useIntl()

  const [teachers, setTeachers] = useState<any>([])
  const [subjects, setSubjects] = useState<any>([])
  const [classes, setClassOptions] = useState<any>([])
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [loading, setLoading] = useState<boolean>(false)
  const dispatch = useDispatch()

  const loadTeachers = () => {
    const onSuccess = (res: any) => {
      setTeachers(
        res.result.data.map((teacher: any) => ({
          label: `${teacher.full_name} (${teacher.level})`,
          value: teacher.id,
        }))
      )
    }
    const onFailure = () => setLoading(true)
    dispatch(getTeacherList({}, onSuccess, onFailure))
  }

  const loadSubjects = () => {
    const onSuccess = (res: any) => {
      setSubjects(
        res.result.data.map((subject: any) => ({
          label: `${subject.name} (${subject.class_name})`,
          value: subject.id,
        }))
      )
    }
    const onFailure = () => setLoading(true)
    dispatch(getSubjects({}, onSuccess, onFailure))
  }

  const fetchClassData = () => {
    setLoading(true)
    const onSuccess = (res: any) => {
      if (res.result?.data) {
        setClassOptions(
          res.result.data.map((item: any) => ({
            label: `${item.name} (${item.branch_name})`,
            value: item.id,
          }))
        )
      }
      setLoading(false)
    }
    const onFailure = () => setLoading(false)
    dispatch(getClasses({}, onSuccess, onFailure))
  }

  useEffect(() => {
    loadTeachers()
    loadSubjects()
    fetchClassData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Collect selected values from all dropdowns
  const selectedValues = [filters.rows, filters.subRows, filters.columns].filter(Boolean)

  // Filter out already selected options
  const getFilteredOptions = (options: any[], currentValue: any) => {
    return options.filter(
      (option) => option.value === currentValue || !selectedValues.includes(option.value)
    )
  }

  if (!teachers.length || !subjects.length || !classes.length) {
    return <div>Loading...</div>
  }

  return (
    <Row className='mb-4'>
      {[
        {label: 'Rows', key: 'rows'},
        {label: 'SubRows', key: 'subRows'},
        {label: 'Columns', key: 'columns'},
      ].map(({label, key}) => (
        <Col xs={12} sm={6} md={3} className='mb-2' key={key}>
          <Form.Group controlId={`${key}Select`}>
            <Form.Label>{label}</Form.Label>
            <Form.Control
              as='select'
              value={filters[key]}
              onChange={(e) => setFilters({...filters, [key]: e.target.value})}
            >
              <option value=''>Select...</option>
              {getFilteredOptions(
                [
                  {label: 'Time Slots', value: 'timeSlot'},
                  {label: 'Days', value: 'day'},
                  {label: 'Teachers', value: 'teacherName'},
                  {label: 'Classes', value: 'className'},
                  {label: 'Rooms', value: 'roomId'},
                ],
                filters[key]
              ).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Form.Control>
          </Form.Group>
        </Col>
      ))}

      {/* Teacher Filter */}
      <Col xs={12} sm={6} md={3} className='mb-2'>
        <Form.Group controlId='teacherSelect'>
          <Form.Label>{intl.formatMessage({id: 'MENU.TEACHER'})}</Form.Label>
          <Form.Control
            as='select'
            value={filters.selectedTeacher}
            onChange={(e) => setFilters({...filters, selectedTeacher: e.target.value})}
          >
            <option value=''>All Teachers</option>
            {teachers.map((teacher: any) => (
              <option key={teacher.value} value={teacher.value}>
                {teacher.label}
              </option>
            ))}
          </Form.Control>
        </Form.Group>
      </Col>

      {/* Class Filter */}
      <Col xs={12} sm={6} md={3} className='mb-2'>
        <Form.Group controlId='classSelect'>
          <Form.Label>{intl.formatMessage({id: 'MENU.CLASS'})}</Form.Label>
          <Form.Control
            as='select'
            value={filters.selectedClass}
            onChange={(e) => setFilters({...filters, selectedClass: e.target.value})}
          >
            <option value=''>All Classes</option>
            {classes.map((classItem: any) => (
              <option key={classItem.value} value={classItem.value}>
                {classItem.label}
              </option>
            ))}
          </Form.Control>
        </Form.Group>
      </Col>

      {/* Show Intervals Toggle */}
      <Col xs={12} sm={6} md={3} className='mt-10'>
        <Form.Group controlId='showIntervals'>
          <label className='form-check form-switch form-check-custom form-check-solid'>
            <input
              className='form-check-input'
              type='checkbox'
              checked={filters.showIntervals}
              onChange={() => setFilters({...filters, showIntervals: !filters.showIntervals})}
            />
            <span className='form-check-label fw-semibold text-muted'>
              {filters.showIntervals
                ? intl.formatMessage({id: 'SCHEDULE.TIMETABLE.HIDE_INTERVALS'})
                : intl.formatMessage({id: 'SCHEDULE.TIMETABLE.SHOW_INTERVALS'})}
            </span>
          </label>
        </Form.Group>
      </Col>
    </Row>
  )
}
