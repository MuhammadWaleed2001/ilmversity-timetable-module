export const timeSlots = [
  '07:00 AM - 08:00 AM',
  '08:00 AM - 09:00 AM',
  '09:00 AM - 10:00 AM',
  '10:00 AM - 11:00 AM',
  '11:00 AM - 12:00 PM',
  '12:00 PM - 01:00 PM',
  '01:00 PM - 02:00 PM',
  '02:00 PM - 03:00 PM',
  '03:00 PM - 04:00 PM',
  '04:00 PM - 05:00 PM',
]

export const extractStartTime = (timeSlot) => timeSlot.split(' - ')[0]

export const parseTime = (timeString) => {
  const [time, modifier] = timeString.split(' ')
  const [hours, minutes] = time.split(':').map((part) => parseInt(part, 10))
  const date = new Date()
  if (modifier === 'PM' && hours !== 12) {
    date.setHours(hours + 12, minutes, 0, 0) // PM logic, except for 12 PM
  } else if (modifier === 'AM' && hours === 12) {
    date.setHours(0, minutes, 0, 0) // Handle 12 AM as midnight
  } else {
    date.setHours(hours, minutes, 0, 0) // AM logic or 12 PM logic
  }
  return date
}

export const doesTimeSlotMatchEvent = (startTime, endTime, rowTimeSlot) => {
  const [rowStart, rowEnd] = rowTimeSlot.split(' - ')

  const eventStartTime = parseTime(startTime)
  const eventEndTime = parseTime(endTime)
  const rowStartTime = parseTime(rowStart)
  const rowEndTime = parseTime(rowEnd)

  return (
    (eventStartTime < rowEndTime && eventEndTime > rowStartTime) ||
    (rowStartTime < eventEndTime && rowEndTime > eventStartTime)
  )
}

export const isEventInTimeSlot = (startTime, endTime, rowValue) => {
  return doesTimeSlotMatchEvent(startTime, endTime, rowValue)
}
export const timeToMinutes = (time) => {
  if (!time || typeof time !== 'string') return 0

  // Check if time is in 24-hour format (HH:mm)
  const twentyFourHourFormat = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/
  if (twentyFourHourFormat.test(time)) {
    const [hours, minutes] = time.split(':').map(Number)
    return hours * 60 + minutes
  }

  // Handle 12-hour format (HH:mm AM/PM)
  const [timePart, period] = time.split(' ')
  if (!timePart) return 0

  let [hours, minutes] = timePart.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) return 0

  if (period === 'PM' && hours !== 12) {
    hours += 12 // Convert PM to 24-hour format
  }
  if (period === 'AM' && hours === 12) {
    hours = 0 // Convert 12 AM to 00:00
  }
  return hours * 60 + minutes
}

export const formatOptions = (data, labelKey, valueKey) =>
  data.map((item) => ({label: item[labelKey], value: item[valueKey]}))

export const getLabelById = (arr, id) => arr.find((item) => item.value === id)?.label || 'Unknown'

export const dayMapping = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
}

export const TIMETABLE_CATEGORIES = {
  SCHOOL: 1,
  TEACHER: 2,
  TEACHER_SPECIFIC: 3,
  CLASS: 4,
  VENUE: 5,
  CLASS_SPECIFIC: 6,
  SUBJECT: 7,
}
export const TIMETABLE_SUBCATEGORIES = {
  SCHOOL_TIMINGS: 1,
  SCHOOL_TIMINGS_FRIDAY: 2,
  BREAK_TIMINGS: 3,
  BREAK_TIMINGS_FRIDAY: 4,
  MAX_PERIODS_PER_DAY: 5,
  OFF_DAY_IN_THE_WEEK: 6,
  MAX_LESSONS_PER_TEACHER_PER_DAY: 7,
  MAX_HOURS_PER_MINUTES_PER_TEACHER_PER_DAY: 8,
  SUBJECT_PREFERENCE: 9,
  AVAILABILITY: 11,
  CLASS_PREFERENCE: 23,
  COURSE_ALLOCATION: 12,
  COURSE_ALLOCATION_TEACHER_SPECIFIC: 13,
  BREAK_TIMINGS_PER_DAY: 22,
}

export const parseTimeToMinutes = (timeString) => {
  if (!timeString || typeof timeString !== 'string') return 0 // Prevent errors

  const [time, modifier] = timeString.split(' ') // Ensure timeString is valid
  if (!time) return 0 // In case split fails

  const [hours, minutes] = time.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) return 0 // Prevent NaN cases

  let totalMinutes = hours * 60 + minutes

  if (modifier === 'PM' && hours !== 12) {
    totalMinutes += 12 * 60
  } else if (modifier === 'AM' && hours === 12) {
    totalMinutes -= 12 * 60
  }

  return totalMinutes
}

export const getUniqueValues = (key, timetableData) => {
  let values = [
    ...new Set(
      timetableData.map((entry) => {
        if (key === 'roomName') {
          return entry.roomName || `Room ${entry.roomId}` // Use roomName if available, otherwise default
        }
        return entry[key]
      })
    ),
  ]
  if (key === 'roomName') {
    // Separate numeric and non-numeric room names
    const numeric = values
      .filter((v) => /^\d+$/.test(v))
      .map(Number)
      .sort((a, b) => a - b)
      .map(String)
    const nonNumeric = values.filter((v) => !/^\d+$/.test(v))
    values = [...numeric, ...nonNumeric]
  }
  return values
}

export const getEventGridPosition = (rows, subRows, event) => {
  if (rows === 'room' || subRows === 'room') {
    return {startColumnIndex: 0, spanColumns: '100%', left: '0%'}
  }

  const eventStartMinutes = timeToMinutes(event.startTime)
  const eventEndMinutes = timeToMinutes(event.endTime)
  const eventDuration = eventEndMinutes - eventStartMinutes
  const minutesPerColumn = 10
  const totalColumns = eventDuration / minutesPerColumn

  const startColumnIndex = Math.floor(eventStartMinutes / minutesPerColumn)
  const leftOffsetMinutes = eventStartMinutes - startColumnIndex * minutesPerColumn
  const leftP = (leftOffsetMinutes / minutesPerColumn) * 100

  return {
    startColumnIndex,
    spanColumns: `${totalColumns * (100 / 6)}%`,
    left: `${leftP}%`,
  }
}

export const getValueAsDate = (time) => {
  if (!time) return undefined
  const date = new Date()
  const [hours, minutes] = time.split(':').map((part) => parseInt(part, 10))
  date.setHours(hours, minutes, 0, 0) // Set hours and minutes from the passed time string
  return date
}

export const isValidDate = (str) => {
  const date = new Date(str)
  return !isNaN(date.getTime())
}

export const validateTimeRange = (startTime, endTime) => {
  if (!startTime || !endTime) return true // Let required validation handle this case

  // If either is a string in HH:MM format and not a Date object
  let startTimeString = startTime
  let endTimeString = endTime

  // Convert Date objects to strings if needed
  if (startTime instanceof Date) {
    startTimeString = startTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  if (endTime instanceof Date) {
    endTimeString = endTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  const startMinutes = timeToMinutes(startTimeString)
  const endMinutes = timeToMinutes(endTimeString)

  return endMinutes > startMinutes
}

// Messages that can be used with the validation
export const TIME_VALIDATION_MESSAGES = {
  END_TIME_BEFORE_START: 'End time must be after start time',
  INVALID_START_TIME: 'Invalid start time format',
  INVALID_END_TIME: 'Invalid end time format',
}

export const convertMinutesToTime = (minutes) => {
  if (!minutes || isNaN(minutes)) return '00:00'
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${remainingMinutes.toString().padStart(2, '0')}`
}

export const convertTimeToMinutes = (time) => {
  if (!time) return 0
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export const mergeConsecutiveEvents = (events) => {
  if (!Array.isArray(events)) return []

  const sorted = [...events].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day
    if (a.teacher_id !== b.teacher_id) return a.teacher_id - b.teacher_id
    if (a.classId !== b.classId) return a.classId - b.classId
    if (a.subjectId !== b.subjectId) return a.subjectId - b.subjectId
    if (a.roomName !== b.roomName) return a.roomName.localeCompare(b.roomName)
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  })

  const merged = []

  for (const current of sorted) {
    const last = merged[merged.length - 1]
    if (
      last &&
      last.day === current.day &&
      last.teacher_id === current.teacher_id &&
      last.classId === current.classId &&
      last.subjectId === current.subjectId &&
      last.roomName === current.roomName &&
      last.endTime === current.startTime
    ) {
      // This is a merged event - mark it and update end time
      last.endTime = current.endTime
      last.isMerged = true // Mark as merged
    } else {
      merged.push({...current})
    }
  }

  return merged
}
