import clsx from 'clsx'
import CustomSelect from 'common/components/CustomSelect'
import {DatePicker} from 'common/components/Fields'
import {Form, Formik} from 'formik'
import {isEmpty} from 'lodash'
import React, {useCallback, useEffect, useState} from 'react'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {toast} from 'react-toastify'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'
import {getConstraintById, updateConstraint} from 'setup/redux/Actions/Timetable/timetable'

import {
  TIMETABLE_SUBCATEGORIES,
  TIME_VALIDATION_MESSAGES,
  convertMinutesToTime,
  getValueAsDate,
  isValidDate,
  validateTimeRange,
} from './components/utils'

const Edit = ({
  id,
  subCategoryId,
  allowed_values,
  shouldReloadForm,
  editConstraint,
  level_id,
  duration_id,
}: any) => {
  const [teachers, setTeachers] = useState<any>(null)
  const [subjects, setSubjects] = useState<any>(null)
  const [classes, setClassOptions] = useState<any>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [value, setValue] = useState<any>(null)
  const dispatch = useDispatch()
  const [startTime, setStartTime] = useState<any>(null)
  const [endTime, setEndTime] = useState<any>(null)
  const [, setDay] = useState<any>()
  const [classId, setClassId]: any = useState()
  const [, setDuration] = useState<any>(null)

  const [constraint, setConstraint] = useState<any>(null)
  const [initialValues, setInitialValues] = useState<any>({})
  const intl = useIntl()

  // Add parsed values state to avoid repeated parsing
  const [parsedAllowedValues, setParsedAllowedValues] = useState<any>(null)
  const [parsedConstraintData, setParsedConstraintData] = useState<any>(null)

  const [formStates, setFormStates] = useState<{timeError: string | null}>({
    timeError: null,
  })
  const loadConstraint = () => {
    if (!level_id || !duration_id) {
      return
    }
    setLoading(true)

    const onSuccess = (res: any) => {
      const data = res.result
      setConstraint(data[0])
      setLoading(false)
    }

    const onFailure = (error: any) => {
      console.error('Failed to load constraint:', error)
      setLoading(false)
    }
    dispatch(
      getConstraintById(
        {
          id: id,
          level_id,
          duration_id,
        },
        onSuccess,
        onFailure
      )
    )
  }

  const loadTeachers = () => {
    const onSuccess = (res: any) => {
      const teachersList = res.result.data.map((teacher: any) => ({
        label: `${teacher.full_name} (${teacher.level})`,
        value: teacher.id,
      }))
      setTeachers(teachersList)
    }
    const onFailure = () => {
      setLoading(true)
    }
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
    const onFailure = () => {
      setLoading(true)
    }
    dispatch(getSubjects({}, onSuccess, onFailure))
  }

  const fetchClassData = () => {
    setLoading(true)
    const onSuccess = (res: any) => {
      if (res.result?.data) {
        const classes = res.result.data.map((item: any) => {
          return {
            label: item.name + ' (' + item.branch_name + ')',
            value: item.id,
          }
        })
        setClassOptions(classes)
      }
      setLoading(false)
    }
    const onFailure = () => {
      setLoading(false)
    }
    dispatch(getClasses({}, onSuccess, onFailure))
  }

  useEffect(() => {
    if (parseInt(id) !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC)
      loadConstraint()
    loadTeachers()
    loadSubjects()
    fetchClassData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]) // Add id as dependency to reload when id changes

  // Parse allowed_values once when it changes
  useEffect(() => {
    if (allowed_values) {
      try {
        const fixedJsonString = allowed_values.replace(/,(\s*})/g, '$1')
        const parsed =
          parseInt(id) !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
            ? JSON.parse(allowed_values)
            : JSON.parse(fixedJsonString)
        setParsedAllowedValues(parsed)
      } catch (error) {
        console.error('Error parsing allowed_values:', error)
        setParsedAllowedValues(null)
      }
    }
  }, [allowed_values, id])

  // Parse constraint data once when constraint changes
  useEffect(() => {
    if (constraint?.data) {
      try {
        const parsed = JSON.parse(constraint.data)
        setParsedConstraintData(parsed)
      } catch (error) {
        console.error('Error parsing constraint data:', error)
        setParsedConstraintData(null)
      }
    } else {
      setParsedConstraintData(null)
    }
  }, [constraint])

  // Dynamically determine the validation type
  const getValidationType = useCallback(
    (parsedValues: any) => {
      const validationFields = {
        number: false,
        time: false,
        day: false,
        teacherSubject: false,
        teacher: false,
        subject: false,
        class: false,
        type: false,
      }
      const fields: any = {}

      if (!parsedValues) return {validationFields, fields}

      for (const key in parsedValues) {
        const value = parsedValues[key]
        // Time-based check (for start and end time)
        if (value.dataType === 'time') {
          validationFields.time = true
        }

        // Day check
        else if (key.includes('day') && value.dataType === 'int') {
          validationFields.day = true
        }
        // Teacher and Subject check
        else if (key === 'teacherId' && value.dataType === 'int') {
          validationFields.teacher = true
        } else if (key === 'subjectId' && value.dataType === 'int') {
          validationFields.subject = true
        } else if (key === 'classId' && value.dataType === 'int') {
          validationFields.class = true
        }
        // Numeric check (for number input)
        else if (value.dataType === 'int' || value === 'float' || value === 'minutes') {
          validationFields.number = true
          fields[key] = 'number' // mark the integer field for dynamic generation
        }
      }

      // Add type field specifically for Break Timings Per Day (ID: 22)
      if (parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY) {
        validationFields.type = true
      }

      return {validationFields, fields}
    },
    [id]
  )

  const [validationFields, setValidationFields] = useState<any>({})
  const [fields, setFields] = useState<any>({})

  useEffect(() => {
    if (!parsedAllowedValues) return

    const {validationFields, fields} = getValidationType(parsedAllowedValues)

    // Force type field for BREAK_TIMINGS_PER_DAY
    if (parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY) {
      validationFields.type = true
    }

    // Also check constraint subcategory if available (using subcategory_id field)
    if (
      constraint?.subcategory_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY ||
      constraint?.sub_category_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY
    ) {
      validationFields.type = true
    }

    setValidationFields(validationFields)
    setFields(fields)
    // Initialize form values based on parsed values
  }, [
    parsedAllowedValues,
    id,
    getValidationType,
    constraint?.subcategory_id,
    constraint?.sub_category_id,
  ])
  useEffect(() => {
    if (!isEmpty(constraint) && parsedConstraintData && parsedAllowedValues) {
      const initialValues: any = {}

      Object.keys(parsedConstraintData).forEach((key) => {
        const dataKey = key.toLowerCase()

        // Special handling for totalPeriods case
        if (dataKey === 'totalperiods') {
          initialValues['totalPeriods'] = parsedConstraintData[key]
          setValue(parsedConstraintData[key])
        } else if (dataKey.includes('start_time') || dataKey.includes('starttime')) {
          const startTimeValue = getValueAsDate(parsedConstraintData[key])
          // For Break Timings and Break Timings Per Day, format the time values as HH:MM strings
          if (
            parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS ||
            parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY
          ) {
            // Get the raw time string from the data
            const rawStartTime = parsedConstraintData.start_time || parsedConstraintData.startTime
            const rawEndTime = parsedConstraintData.end_time || parsedConstraintData.endTime

            // Format as HH:MM if it's a date object
            if (startTimeValue) {
              const hours = startTimeValue.getHours().toString().padStart(2, '0')
              const minutes = startTimeValue.getMinutes().toString().padStart(2, '0')
              const formattedStartTime = `${hours}:${minutes}`

              initialValues['start_time'] = formattedStartTime
              setStartTime(formattedStartTime)
            } else {
              initialValues['start_time'] = rawStartTime
              setStartTime(rawStartTime)
            }

            // Get and format end time
            const endTimeValue = getValueAsDate(rawEndTime)

            if (endTimeValue) {
              const hours = endTimeValue.getHours().toString().padStart(2, '0')
              const minutes = endTimeValue.getMinutes().toString().padStart(2, '0')
              const formattedEndTime = `${hours}:${minutes}`

              initialValues['end_time'] = formattedEndTime
              setEndTime(formattedEndTime)
            } else {
              initialValues['end_time'] = rawEndTime
              setEndTime(rawEndTime)
            }
          } else {
            // For non-Break Timings and non-Break Timings Per Day constraints
            initialValues['startTime'] = startTimeValue
            setStartTime(startTimeValue)

            const endTimeValue = getValueAsDate(
              parsedConstraintData.end_time || parsedConstraintData.endTime
            )
            initialValues['endTime'] = endTimeValue
            setEndTime(endTimeValue)
          }

          if (parsedConstraintData.duration) {
            initialValues['duration'] = parsedConstraintData.duration
            setDuration(parsedConstraintData.duration)
          }
        } else if (parsedAllowedValues[`${key}`] && parsedAllowedValues[key].dataType === 'int') {
          // Check if the key exists in parsedAllowedValues and has dataType "int"
          initialValues[key] = parsedConstraintData[key]
          setValue(parsedConstraintData[key])

          // Special handling for totalPeriods
          if (key === 'totalPeriods' || key.toLowerCase() === 'totalperiods') {
            initialValues['totalPeriods'] = parsedConstraintData[key]
          }
        } else if (key === 'teacherId' || key === 'subjectId' || key === 'classId') {
          initialValues[key] = parsedConstraintData[key]
        } else if (key === 'type') {
          // Handle type field for Break Timings Per Day
          initialValues[key] = parsedConstraintData[key]
        } else if (dataKey.includes('day')) {
          // Make sure day value is properly set regardless of whether it uses 0-6 or 1-7 for days
          const dayValue = parsedConstraintData[key]
          initialValues['day'] = dayValue
          setDay(dayValue)
        }
      })

      // Set the form's initialValues once the data is ready
      setInitialValues(initialValues)
    }
  }, [constraint, parsedConstraintData, parsedAllowedValues, id])
  useEffect(() => {
    if (parseInt(id) === TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC) {
      setInitialValues(editConstraint)
    }
  }, [editConstraint, id])

  // Effect to validate break timings when times change
  useEffect(() => {
    // Only run validation for Break Timings and Break Timings Per Day and if both times are set
    const isBreakTimings =
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS ||
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY

    if (isBreakTimings && startTime && endTime) {
      // Perform the validation
      if (!validateTimeRange(startTime, endTime)) {
        setFormStates((prev) => ({
          ...prev,
          timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        }))
      } else {
        setFormStates((prev) => ({...prev, timeError: null}))
      }
    }
  }, [startTime, endTime, id])

  if (loading) {
    return (
      <span
        className='indicator-progress'
        style={{display: 'block', margin: 'auto', padding: '10px', alignItems: 'center'}}
      >
        Please wait... <span className='spinner-border spinner-border-sm align-middle ms-2'></span>
      </span>
    )
  }
  const handleSubmit = (values: any, actions: any) => {
    // Check for time validation errors first
    const isBreakTimings =
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS ||
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY

    // Validate time ranges for both field naming conventions
    if (validationFields.time && values.startTime && values.endTime) {
      if (!validateTimeRange(values.startTime, values.endTime)) {
        setFormStates((prev) => ({
          ...prev,
          timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        }))
        actions.setSubmitting(false)
        return
      }
    }

    // Special validation for Break Timings that might use start_time/end_time fields
    if (isBreakTimings && values.start_time && values.end_time) {
      if (!validateTimeRange(values.start_time, values.end_time)) {
        setFormStates((prev) => ({
          ...prev,
          timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        }))
        actions.setSubmitting(false)
        return
      }
    }

    // Clear any existing time error
    setFormStates((prev) => ({...prev, timeError: null}))

    // Handle form submission logic
    const allowedValuesPayload: any = {}

    if (parseInt(id) !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC) {
      if (!parsedAllowedValues) {
        console.error('parsedAllowedValues is not available')
        actions.setSubmitting(false)
        return
      }

      Object.keys(validationFields).forEach((field) => {
        if (!validationFields[field]) return // Skip if the field is false

        switch (field) {
          case 'number':
            Object.keys(parsedAllowedValues).forEach((key) => {
              allowedValuesPayload[key] = value
            })

            if (values?.duration) {
              allowedValuesPayload.duration = parseInt(values.duration)
            }
            break
          case 'time': {
            const isAvailability = parseInt(subCategoryId) === TIMETABLE_SUBCATEGORIES.AVAILABILITY
            if (isAvailability) {
              // Only send start_time and end_time for AVAILABILITY
              if (startTime) {
                allowedValuesPayload['start_time'] =
                  typeof startTime === 'string'
                    ? startTime
                    : isValidDate(startTime)
                      ? new Date(startTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : startTime
              }
              if (endTime) {
                allowedValuesPayload['end_time'] =
                  typeof endTime === 'string'
                    ? endTime
                    : isValidDate(endTime)
                      ? new Date(endTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : endTime
              }
            } else {
              // Only send startTime and endTime for all other subcategories
              if (startTime) {
                allowedValuesPayload['startTime'] =
                  typeof startTime === 'string'
                    ? startTime
                    : isValidDate(startTime)
                      ? new Date(startTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : startTime
              }
              if (endTime) {
                allowedValuesPayload['endTime'] =
                  typeof endTime === 'string'
                    ? endTime
                    : isValidDate(endTime)
                      ? new Date(endTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : endTime
              }
            }
            break
          }

          case 'day':
            if (values?.day) allowedValuesPayload.day = values?.day
            break

          case 'teacher':
            if (values?.teacherId) allowedValuesPayload.teacherId = values.teacherId
            break

          case 'subject':
            if (values?.subjectId) allowedValuesPayload.subjectId = values.subjectId
            break

          case 'class':
            if (values?.classId) allowedValuesPayload.classId = values.classId
            break
          case 'type':
            if (values?.type) allowedValuesPayload.type = values.type
            break
          default:
            break
        }
      })

      // Special handling for BREAK_TIMINGS_PER_DAY type field - ensure it's always included if present
      if (
        (constraint && validationFields.time && validationFields.day) ||
        constraint?.subcategory_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY ||
        constraint?.sub_category_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY
      ) {
        if (values?.type) {
          allowedValuesPayload.type = values.type
        }
      }
    } // Close the if statement

    const payload = {
      data: {
        ...(parseInt(id) === TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
          ? {
              classId: values?.classId,
              className: classId?.label,
              teacherId: values?.teacherId,
              subjectId: values?.subjectId,
            }
          : allowedValuesPayload),
      },
    }
    const onSuccess = () => {
      actions.setSubmitting(false)
      toast.success(intl.formatMessage({id: 'TIMETABLE.ADD_CONSTRAINT_SUCCESS'}))
      shouldReloadForm(true)
    }

    const onFailure = () => {
      actions.setSubmitting(false)
    }

    const finalPayload =
      parseInt(id) !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
        ? {...payload}
        : {...payload, subCategoryId: TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC}

    dispatch(
      updateConstraint(
        constraint?.id || TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC,
        finalPayload,
        onSuccess,
        onFailure
      )
    )
  }
  const validateForm = (values: any) => {
    const errors: any = {}

    // Check if this is Break Timings or Break Timings Per Day constraint
    const isBreakTimings =
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS ||
      parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY

    // Standard time validation for non-break timings
    if (validationFields.time && !isBreakTimings && values.startTime && values.endTime) {
      if (!validateTimeRange(values.startTime, values.endTime)) {
        errors.endTime = TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START
        setFormStates((prev) => ({
          ...prev,
          timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        }))
      } else {
        setFormStates((prev) => ({...prev, timeError: null}))
      }
    }

    // Special handling for Break Timings that use start_time/end_time fields
    if (isBreakTimings && values.start_time && values.end_time) {
      if (!validateTimeRange(values.start_time, values.end_time)) {
        errors.end_time = TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START
        setFormStates((prev) => ({
          ...prev,
          timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        }))
      } else {
        setFormStates((prev) => ({...prev, timeError: null}))
      }
    }

    // Validation for Maximum Periods Per Day
    if (validationFields.number) {
      Object.keys(fields).forEach((field) => {
        if (
          field === 'totalPeriods' ||
          field === 'maximumPeriodsPerDay' ||
          field === 'MaximumPeriodsPerDay'
        ) {
          const value = values[field]
          if (value !== undefined && value !== null) {
            if (value < 1) {
              errors[field] = 'Value must be at least 1'
            } else if (value > 50) {
              errors[field] = 'Value cannot be more than 50'
            }
          }
        }
      })
    }

    return errors
  }

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={handleSubmit}
      validate={validateForm}
      enableReinitialize={true} // Add this to ensure form refreshes when initialValues change
    >
      {({values, setFieldValue, errors}) => {
        return (
          <Form>
            <div className='card card-xl-stretch mb-xl-8 min-h-125px'>
              <div className='card-body column d-flex flex-column'>
                {/* Render fields based on allowed_values object */}
                {validationFields.time &&
                  parseInt(id) !== TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS &&
                  parseInt(id) !== TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY && (
                    <>
                      <div className='mb-3'>
                        <label className={clsx('form-label')}>
                          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_START_TIME'})}
                        </label>
                        <DatePicker
                          name='startTime'
                          groupClass='me-1'
                          options={{
                            dateFormat: 'H:i',
                            noCalendar: true,
                            enableTime: true,
                          }}
                          onChange={(date) => {
                            const time = new Date(date[0]).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })
                            setFieldValue('startTime', time)
                            setStartTime(time)

                            // Validate time range if both times are set
                            if (endTime && !validateTimeRange(time, endTime)) {
                              setFormStates((prev) => ({
                                ...prev,
                                timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
                              }))
                            } else if (endTime) {
                              setFormStates((prev) => ({...prev, timeError: null}))
                            }
                          }}
                          isClearable
                          value={startTime}
                        />
                      </div>
                      <div className='mb-3'>
                        <label className={clsx('form-label')}>
                          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_END_TIME'})}
                        </label>
                        <DatePicker
                          name='endTime'
                          groupClass='me-1'
                          options={{
                            dateFormat: 'H:i',
                            noCalendar: true,
                            enableTime: true,
                          }}
                          onChange={(date) => {
                            const time = new Date(date[0]).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })
                            setFieldValue('endTime', time)
                            setEndTime(time)

                            // Validate time range if both times are set
                            if (startTime && !validateTimeRange(startTime, time)) {
                              setFormStates((prev) => ({
                                ...prev,
                                timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
                              }))
                            } else if (startTime) {
                              setFormStates((prev) => ({...prev, timeError: null}))
                            }
                          }}
                          isClearable
                          value={endTime}
                        />
                        {formStates.timeError && (
                          <div className='text-danger mt-1'>{formStates.timeError}</div>
                        )}
                      </div>
                    </>
                  )}
                {/* Special handling for Break Timings and Break Timings Per Day */}
                {(parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS ||
                  parseInt(id) === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY) && (
                  <>
                    <div className='mb-3'>
                      <label className={clsx('form-label')}>
                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_START_TIME'})}
                      </label>
                      <DatePicker
                        name='start_time'
                        groupClass='me-1'
                        options={{
                          dateFormat: 'H:i',
                          noCalendar: true,
                          enableTime: true,
                        }}
                        onChange={(date) => {
                          if (!date || date.length === 0) {
                            setFieldValue('start_time', null)
                            setStartTime(null)
                            return
                          }

                          // Format time as HH:MM (24-hour)
                          const selectedDate = new Date(date[0])
                          const hours = selectedDate.getHours().toString().padStart(2, '0')
                          const minutes = selectedDate.getMinutes().toString().padStart(2, '0')
                          const time = `${hours}:${minutes}`

                          setFieldValue('start_time', time)
                          setStartTime(time)

                          // Validate time range if both times are set
                          if (endTime) {
                            if (!validateTimeRange(time, endTime)) {
                              setFormStates((prev) => ({
                                ...prev,
                                timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
                              }))
                            } else {
                              setFormStates((prev) => ({...prev, timeError: null}))
                            }
                          }
                        }}
                        isClearable
                        value={startTime}
                      />
                    </div>
                    <div className='mb-3'>
                      <label className={clsx('form-label')}>
                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_END_TIME'})}
                      </label>
                      <DatePicker
                        name='end_time'
                        groupClass='me-1'
                        options={{
                          dateFormat: 'H:i',
                          noCalendar: true,
                          enableTime: true,
                        }}
                        onChange={(date) => {
                          if (!date || date.length === 0) {
                            setFieldValue('end_time', null)
                            setEndTime(null)
                            return
                          }

                          // Format time as HH:MM (24-hour)
                          const selectedDate = new Date(date[0])
                          const hours = selectedDate.getHours().toString().padStart(2, '0')
                          const minutes = selectedDate.getMinutes().toString().padStart(2, '0')
                          const time = `${hours}:${minutes}`

                          setFieldValue('end_time', time)
                          setEndTime(time)

                          // Validate time range if both times are set
                          if (startTime) {
                            if (!validateTimeRange(startTime, time)) {
                              setFormStates((prev) => ({
                                ...prev,
                                timeError: TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
                              }))
                            } else {
                              setFormStates((prev) => ({...prev, timeError: null}))
                            }
                          }
                        }}
                        isClearable
                        value={endTime}
                      />
                      {formStates.timeError && (
                        <div className='text-danger mt-1'>{formStates.timeError}</div>
                      )}
                    </div>
                  </>
                )}
                {validationFields.number && (
                  <>
                    {Object.keys(fields).map((field) => {
                      return (
                        <div className='mb-10' key={field}>
                          <label className='form-label'>{field}</label>{' '}
                          {field === 'classId' ? (
                            <CustomSelect
                              name='classId'
                              label='Class'
                              options={classes}
                              onChange={(e: any) => setClassId(e)}
                            />
                          ) : field === 'totalPeriods' ||
                            field === 'maximumPeriodsPerDay' ||
                            field === 'MaximumPeriodsPerDay' ? (
                            <>
                              <input
                                type='number'
                                className='form-control'
                                name={field}
                                min='1'
                                max='50'
                                value={values[field] || value || ''}
                                onChange={(e) => {
                                  const numValue = parseInt(e.target.value)
                                  setValue(numValue)
                                  setFieldValue(field, numValue)
                                }}
                              />
                              {/* Error display for Maximum Periods Per Day */}
                              {errors[field] && (
                                <div className='text-danger mt-2'>{String(errors[field])}</div>
                              )}
                            </>
                          ) : field === 'duration' || field.toLowerCase().includes('duration') ? (
                            <>
                              <DatePicker
                                name={field}
                                groupClass='me-1'
                                options={{
                                  dateFormat: 'H:i',
                                  noCalendar: true,
                                  enableTime: true,
                                }}
                                onChange={(date) => {
                                  const selectedTime = new Date(date[0])
                                  const hours = selectedTime.getHours()
                                  const minutes = selectedTime.getMinutes()
                                  const totalMinutes = hours * 60 + minutes
                                  setDuration(totalMinutes)
                                  setValue(totalMinutes)
                                  setFieldValue(field, totalMinutes)
                                }}
                                value={values.duration ? convertMinutesToTime(values.duration) : ''}
                                isClearable
                              />
                            </>
                          ) : (
                            <DatePicker
                              name={field}
                              groupClass='me-1'
                              options={{
                                dateFormat: 'H:i',
                                noCalendar: true,
                                enableTime: true,
                              }}
                              onChange={(date) => {
                                const selectedTime = new Date(date[0])
                                const hours = selectedTime.getHours()
                                const minutes = selectedTime.getMinutes()
                                const totalMinutes = hours * 60 + minutes
                                setValue(totalMinutes)
                                setFieldValue(field, totalMinutes)
                              }}
                              value={value ? convertMinutesToTime(value) : ''}
                              isClearable
                            />
                          )}
                        </div>
                      )
                    })}
                  </>
                )}
                {validationFields.teacher && (
                  <>
                    <div className='mb-10'>
                      <CustomSelect
                        name='teacherId'
                        label={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_TEACHER'})}
                        options={teachers}
                      />
                    </div>
                  </>
                )}
                {validationFields.subject && (
                  <>
                    <div className='mb-10'>
                      <CustomSelect
                        name='subjectId'
                        label={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_SUBJECT'})}
                        options={subjects}
                        isDisabled={id === '13'}
                      />
                    </div>
                  </>
                )}
                {validationFields.class && (
                  <>
                    <div className='mb-10'>
                      <CustomSelect
                        name='classId'
                        label={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_CLASS'})}
                        options={classes}
                      />
                    </div>
                  </>
                )}
                {validationFields.day && (
                  <div className='mb-10'>
                    <CustomSelect
                      name='day'
                      label={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_DAY'})}
                      options={[
                        {label: 'Monday', value: 1},
                        {label: 'Tuesday', value: 2},
                        {label: 'Wednesday', value: 3},
                        {label: 'Thursday', value: 4},
                        {label: 'Friday', value: 5},
                        {label: 'Saturday', value: 6},
                        {label: 'Sunday', value: 7},
                      ]}
                      onChange={(day) => setDay(day)}
                    />
                  </div>
                )}{' '}
                {/* Type field for Break Timings Per Day */}
                {(validationFields.type ||
                  constraint?.subcategory_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY ||
                  constraint?.sub_category_id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY ||
                  constraint?.subCategoryId === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY) && (
                  <div className='mb-10'>
                    <CustomSelect
                      name='type'
                      label='Type'
                      required
                      options={[
                        {label: 'Both', value: 'both'},
                        {label: 'Practical', value: 'practical'},
                      ]}
                    />
                  </div>
                )}
                <button
                  type='submit'
                  className='btn btn-primary btn-sm'
                  data-kt-menu-dismiss='true'
                  disabled={!!formStates.timeError}
                >
                  {intl.formatMessage({id: 'GENERAL.SAVE'})}
                </button>
              </div>
            </div>
          </Form>
        )
      }}
    </Formik>
  )
}

export default Edit
