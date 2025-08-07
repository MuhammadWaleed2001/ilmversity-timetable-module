/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/prop-types */
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {restrictToWindowEdges} from '@dnd-kit/modifiers'
import React, {FC, useCallback, useEffect, useRef, useState} from 'react'
import {Button, Table} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {toast} from 'react-toastify'
import {generateTimetable} from 'setup/redux/Actions/Timetable/timetable'
import Swal from 'sweetalert2'

import {FailedItem} from '../ViewTimetable'
import NewEventModal from './NewEventModal'
import PendingChangesModal from './PendingChangesModal'
import './styles.css'
import {
  dayMapping,
  extractStartTime,
  getUniqueValues,
  isEventInTimeSlot,
  mergeConsecutiveEvents,
  timeSlots,
  timeToMinutes,
} from './utils'

// Define consistent colors for both themes
const themeColors = {
  headerBg: '#1F4E79', // Dark blue for headers
  headerText: '#FFFFFF', // White text for headers
  stickyColumnBg: '#E4E6EF', // Light gray for sticky columns (both themes)
  stickyColumnText: '#3F4254', // Dark text for sticky columns (both themes)
  cellBorder: '#BCCCDC', // Consistent border color for all elements
  dayEndBorder: '#1A3A5A', // Dark border for day endings - consistent thickness
}

// Add jiggle animation keyframes
const jigglingAnimationStyle = `
@keyframes jiggle {
  0% { transform: rotate(0deg); }
  25% { transform: rotate(-1deg); }
  50% { transform: rotate(0deg); }
  75% { transform: rotate(1deg); }
  100% { transform: rotate(0deg); }
}

@keyframes pulse-border {
  0% { outline-color: rgba(255, 193, 7, 0.8); }
  50% { outline-color: rgba(255, 193, 7, 0.3); }
  100% { outline-color: rgba(255, 193, 7, 0.8); }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes scaleIn {
  0% { transform: scale(0.8); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

.scheduling-grid-component table {
  border-collapse: collapse !important;
}

.scheduling-grid-component table td,
.scheduling-grid-component table th {
  border: 1px solid #BCCCDC !important;
  position: relative;
  overflow: visible;
}

.day-end-row {
  position: relative;
}

.day-end-row::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background-color: #1A3A5A;
  z-index: 5;
}

.day-end-row-group {
  position: relative;
}

.day-end-row-group::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background-color: #1A3A5A;
  z-index: 5;
}

.constraint-popup {
  position: absolute;
  z-index: 1000;
  background-color: rgba(40, 44, 52, 0.97);
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.5);
  color: white;
  width: 280px;
  animation: scaleIn 0.2s ease-out forwards;
  border: 1px solid rgba(255,87,87,0.5);
  overflow: hidden;
  transform-origin: top left;
}

.constraint-popup-header {
  background-color: rgba(255, 87, 87, 0.9);
  padding: 10px 15px;
  font-weight: bold;
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}

.constraint-popup-body {
  padding: 12px 15px;
}

.constraint-popup-footer {
  padding: 8px 15px;
  border-top: 1px solid rgba(255,255,255,0.1);
  font-size: 11px;
  opacity: 0.7;
  text-align: center;
  background-color: rgba(0,0,0,0.2);
}

.constraint-badge {
  position: absolute;
  top: 0;
  right: 0;
  width: 0;
  height: 0;
  border-style: solid;
  border-width: 0 14px 14px 0;
  border-color: transparent #ffffff transparent transparent;
  transition: all 0.2s ease;
  z-index: 5;
}

.constraint-badge:hover {
  border-width: 0 16px 16px 0;
  filter: brightness(1.1);
}

/* Hide slot count in PDF/print mode */
@media print {
  .slot-count-display {
    display: none !important;
  }
}
`
interface SchedulingGridProps {
  filters: any
  handleOpenEventDetails: (event: any, anchorElement: any) => void
  timetableData: any[]
  handleDeleteTimetable: () => void
  editMode: boolean
  onEventAdded: () => void
  handleSaveChanges: () => void
  saveLoading: boolean
  failedConstraints: FailedItem[]
}

export const SchedulingGrid: FC<SchedulingGridProps> = ({
  handleOpenEventDetails,
  timetableData,
  handleDeleteTimetable,
  filters,
  editMode,
  onEventAdded,
  handleSaveChanges,
  saveLoading,
  failedConstraints = [],
}) => {
  const dispatch = useDispatch()
  const intl = useIntl()
  const [classColors, setClassColors] = useState<any>({})
  const [showNewEventModal, setShowNewEventModal] = useState(false)
  interface NewEventData {
    startTime: string
    endTime: string
    day: number
    roomId: string | number | null
  }
  const [newEventData, setNewEventData] = useState<NewEventData | null>(null)
  const {rows, subRows, columns, showIntervals, selectedClass, selectedTeacher} = filters
  const visitedCells = new Set()

  // Delete functionality states
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false)
  const [slotToDelete, setSlotToDelete] = useState(null)

  // Drag and drop states
  const [activeEvent, setActiveEvent] = useState<any>(null)
  const [draggedEvent, setDraggedEvent] = useState<any>(null)
  const [updatedEvents, setUpdatedEvents] = useState([])

  // Add delete loading state
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Pending changes buffer state
  const [pendingChanges, setPendingChanges] = useState<any[]>([])
  const [showPendingChangesModal, setShowPendingChangesModal] = useState(false)

  // New state for redo functionality
  const [redoStack, setRedoStack] = useState<any[]>([])

  // New state for tracking resize action
  const [activeResize, setActiveResize] = useState<any>(null)

  // Use useRef to maintain color mapping across renders to prevent color changes during drag operations
  const subjectColorMapRef = useRef<any>({})

  // Configure DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px of movement required before drag starts
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250, // Wait 250ms before activating on touch
        tolerance: 5, // Allow 5px of movement during delay
      },
    })
  )

  const handleEmptyCellClick = (rowValue: any, subRowValue: any, columnValue: any) => {
    if (!editMode) return

    // Create variables to store the time and day information
    let startTime = ''
    let endTime = ''
    let day = 1
    let roomId = null

    // Extract time from column if it's a timeSlot
    if (columns === 'timeSlot') {
      const timeSlotParts = columnValue.split(' - ')
      startTime = timeSlotParts[0]
      endTime = timeSlotParts[1]
    }

    // Extract day information
    if (rows === 'day') {
      day = parseInt(rowValue)
    } else if (subRows === 'day' && subRows && subRowValue !== 'default') {
      day = parseInt(subRowValue)
    }

    // Extract room information
    if (rows === 'roomId') {
      roomId = rowValue
    } else if (subRows === 'roomId' && subRows && subRowValue !== 'default') {
      roomId = subRowValue
    }

    setNewEventData({
      startTime,
      endTime,
      day,
      roomId,
    })
    setShowNewEventModal(true)
  }

  const handleSaveNewEvent = (eventData: any) => {
    // Generate a temporary ID to identify this change
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Add the new event to the pendingChanges buffer with proper display names
    setPendingChanges((prev: any) => [
      ...prev,
      {
        tempId,
        changeType: 'new',
        event: {
          ...eventData,
          // The event data from the form already contains the display properties we need
          subjectName: eventData.subjectName,
          teacherName: eventData.teacherName,
          className: eventData.className,
          roomName: eventData.roomName || 'Default Room',
        },
      },
    ])
    setRedoStack([]) // Clear redo stack on new action

    setShowNewEventModal(false)
    toast.success('Event added to pending changes')

    // Return true to signal successful saving (for the modal to reset its state)
    return true
  }

  useEffect(() => {
    if (timetableData) {
      const newClassColors: any = {}
      timetableData.forEach((event) => {
        if (!newClassColors[event.className]) {
          newClassColors[event.className] =
            '#' +
            Math.floor(Math.random() * 16777215)
              .toString(16)
              .padStart(6, '0')
        }
      })
      setClassColors(newClassColors)
    }
  }, [timetableData])

  // Insert the style element for animations
  useEffect(() => {
    const styleElement = document.createElement('style')
    styleElement.innerHTML = jigglingAnimationStyle
    document.head.appendChild(styleElement)

    return () => {
      document.head.removeChild(styleElement)
    }
  }, [])

  // Function to handle discarding a pending change
  const handleDiscardChange = useCallback(
    (tempId: any) => {
      setPendingChanges((prev) => {
        const changeToDiscard: any = prev.find((change: any) => change.tempId === tempId)
        if (changeToDiscard) {
          setRedoStack([changeToDiscard, ...redoStack]) // Add to redo stack
        }
        return prev.filter((change: any) => change.tempId !== tempId)
      })
      toast.info('Change discarded')
    },
    [redoStack]
  )

  // Function to handle redoing a discarded change
  const handleRedo = useCallback(() => {
    if (redoStack.length > 0) {
      const changeToRedo = redoStack[0] // Get the last undone change
      setPendingChanges((prev) => [...prev, changeToRedo])
      setRedoStack((prevRedo) => prevRedo.slice(1)) // Remove from redo stack
      toast.success('Change redone')
    }
  }, [redoStack])

  // Effect to handle Ctrl+Z for undoing pending changes
  useEffect(() => {
    const handleKeyDown = (event: any) => {
      if (event.ctrlKey && event.key === 'z') {
        if (pendingChanges.length > 0) {
          // Get the tempId of the last change
          const lastChangeTempId = pendingChanges[pendingChanges.length - 1].tempId
          handleDiscardChange(lastChangeTempId)
        }
      } else if (event.ctrlKey && (event.key === 'y' || (event.shiftKey && event.key === 'Z'))) {
        handleRedo()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [pendingChanges, handleDiscardChange, redoStack, handleRedo]) // Add redoStack and handleRedo to dependency array

  useEffect(() => {
    // Listen for the custom event to show the pending changes modal
    const handler = () => setShowPendingChangesModal(true)
    window.addEventListener('showPendingChangesModal', handler)
    return () => window.removeEventListener('showPendingChangesModal', handler)
  }, [])

  if (!timetableData) {
    return <div>Loading...</div>
  }

  const getClassColor = (className: string) => classColors[className] || '#ccc'

  const getFilteredData = () => {
    // Create a combined data array that includes both actual timetable data and pending changes
    const combinedData = [...timetableData]

    // Track events marked for deletion
    const deletedEventIds = new Set()

    // Process pending changes
    pendingChanges.forEach((change) => {
      if (change.changeType === 'new') {
        // Add new events with a temporary ID and a flag to mark as pending
        combinedData.push({
          ...change.event,
          id: change.tempId, // Use the tempId as the event ID
          isPending: true, // Mark as pending for visual differentiation
        })
      } else if (change.changeType === 'update') {
        // For updates, replace the existing event with the updated version
        const existingIndex = combinedData.findIndex(
          (event) => event.id === change.previousEvent.id
        )
        if (existingIndex >= 0) {
          combinedData[existingIndex] = {
            ...change.event,
            isPending: true, // Mark as pending
          }
        }
      } else if (change.changeType === 'delete') {
        // For deletions, track the deleted event ID
        deletedEventIds.add(change.event.id)
      }
    })

    // Filter out deleted events
    let filteredData = combinedData.filter((event) => !deletedEventIds.has(event.id))

    // ✅ Merge similar consecutive events BEFORE rendering
    filteredData = mergeConsecutiveEvents(filteredData)

    // Helper to get only rooms with events
    const getRoomsWithEvents = () => {
      const allRoomNames = getUniqueValues('roomName', filteredData)
      return allRoomNames.filter((room) => filteredData.some((event) => event.roomName === room))
    }

    // Helper to get optimized time slots based on filtered data
    const getOptimizedTimeSlots = () => {
      // If no specific teacher or class is selected, return all time slots
      if (!selectedTeacher && !selectedClass) {
        return timeSlots
      }

      // Get the earliest start time and latest end time from filtered data
      let minStartTime: number | null = null
      let maxEndTime: number | null = null

      filteredData.forEach((event) => {
        if (event.startTime) {
          const startTimeMinutes = timeToMinutes(event.startTime)
          if (!minStartTime || startTimeMinutes < minStartTime) {
            minStartTime = startTimeMinutes
          }
        }
        if (event.endTime) {
          const endTimeMinutes = timeToMinutes(event.endTime)
          if (!maxEndTime || endTimeMinutes > maxEndTime) {
            maxEndTime = endTimeMinutes
          }
        }
      })

      // If no events found, return default time slots
      if (!minStartTime || !maxEndTime) {
        return timeSlots
      }

      // Find the appropriate time slots that cover the range from min start to max end
      const relevantTimeSlots = timeSlots.filter((slot) => {
        const [slotStartTime, slotEndTime] = slot.split(' - ')
        const slotStartMinutes = timeToMinutes(slotStartTime)
        const slotEndMinutes = timeToMinutes(slotEndTime)

        // Include slot if it overlaps with the event time range
        return slotStartMinutes < (maxEndTime || 0) && slotEndMinutes > (minStartTime || 0)
      })

      // Ensure we have at least one time slot
      return relevantTimeSlots.length > 0 ? relevantTimeSlots : timeSlots.slice(0, 1)
    }

    const optimizedTimeSlots = getOptimizedTimeSlots()

    const rowValues =
      rows === 'timeSlot'
        ? optimizedTimeSlots
        : rows === 'day'
          ? [1, 2, 3, 4, 5]
          : rows === 'roomId'
            ? getRoomsWithEvents() // Only rooms with events
            : getUniqueValues(rows, filteredData) // Use filteredData instead

    const subRowValues =
      subRows === 'timeSlot'
        ? optimizedTimeSlots
        : subRows === 'day'
          ? [1, 2, 3, 4, 5]
          : subRows === 'roomId'
            ? getRoomsWithEvents() // Only rooms with events
            : !subRows || subRows === '' || subRows === null || subRows === undefined
              ? ['default'] // Single default subrow when no subRows filter is selected
              : getUniqueValues(subRows, filteredData) // Use filteredData instead

    const columnValues =
      columns === 'timeSlot'
        ? optimizedTimeSlots
        : columns === 'day'
          ? [1, 2, 3, 4, 5]
          : columns === 'room'
            ? getRoomsWithEvents() // Only rooms with events
            : getUniqueValues(columns, filteredData) // Use filteredData instead

    const grid = rowValues.map((rowValue) => {
      return subRowValues.map((subRowValue) => {
        return columnValues.map((columnValue) => {
          const filteredEvents = filteredData.filter((entry) => {
            // Use filteredData instead
            const rowCondition =
              rows === 'timeSlot'
                ? isEventInTimeSlot(entry.startTime, entry.endTime, rowValue)
                : rows === 'day'
                  ? parseInt(entry[rows]) === parseInt(rowValue)
                  : rows === 'roomId'
                    ? entry.roomName === rowValue
                    : entry[rows] == rowValue

            const subRowCondition =
              !subRows || subRows === '' || subRows === null || subRows === undefined
                ? true // No subrow filtering when subRows is not set
                : subRows === 'timeSlot'
                  ? isEventInTimeSlot(entry.startTime, entry.endTime, subRowValue)
                  : subRows === 'day'
                    ? parseInt(entry[subRows]) === parseInt(subRowValue)
                    : subRows === 'roomId'
                      ? entry.roomName === subRowValue
                      : entry[subRows] == subRowValue

            const columnCondition =
              columns === 'timeSlot'
                ? isEventInTimeSlot(entry.startTime, entry.endTime, columnValue)
                : columns === 'day'
                  ? parseInt(entry[columns]) === parseInt(columnValue)
                  : columns === 'room'
                    ? entry.roomName === columnValue
                    : entry[columns] == columnValue

            const teacherCondition = selectedTeacher === '' || entry.teacher_id == selectedTeacher
            const classCondition = selectedClass === '' || entry.classId == selectedClass

            return (
              rowCondition &&
              subRowCondition &&
              columnCondition &&
              teacherCondition &&
              classCondition
            )
          })

          return filteredEvents
        })
      })
    })

    // Calculate daily counts if rows are by day
    let dailyCounts = null
    if (rows === 'day') {
      dailyCounts = rowValues.reduce((acc, day) => {
        acc[day] = filteredData.filter((event) => parseInt(event.day) === parseInt(day)).length
        return acc
      }, {})
    }

    return {rowValues, subRowValues, columnValues, grid, dailyCounts}
  }

  const {rowValues, subRowValues, columnValues, grid, dailyCounts} = getFilteredData()

  // Color generation functions using the ref from hooks section
  const generateColor = () => {
    const colors = [
      '#df5286', ///pink
      '#7fa900', ///green
      '#F57F17', //orange
      '#357CD2', //blue
      '#8E24AA', //purple
      '#00BDAE', //teal
      '#1AAA55', //green
      '#710193', //dark purple
      '#FEC200', //yellow
    ]
    return colors[Object.keys(subjectColorMapRef.current).length % colors.length] // Cycle through colors
  }

  const getSubjectColor = (subjectName: string) => {
    if (!subjectColorMapRef.current[subjectName]) {
      subjectColorMapRef.current[subjectName] = generateColor() // Assign new color
    }
    return subjectColorMapRef.current[subjectName] // Return existing color
  }

  const getEventGridPosition = (
    event: {startTime: any; endTime: any; isMerged?: boolean},
    columnStartTime: any,
    columnIndex: number,
    columnValues: string | any[]
  ) => {
    const eventStartMinutes = timeToMinutes(event.startTime)
    const eventEndMinutes = timeToMinutes(event.endTime)
    const eventDuration = eventEndMinutes - eventStartMinutes

    const columnStartMinutes = timeToMinutes(columnStartTime)
    const columnEndMinutes =
      columnIndex + 1 < columnValues.length
        ? timeToMinutes(columnValues[columnIndex + 1])
        : columnStartMinutes + 60 // Assume 1-hour columns if not explicitly defined

    const minutesPerColumn = columnEndMinutes - columnStartMinutes

    // Left Offset Calculation
    let leftOffset = 0
    if (eventStartMinutes > columnStartMinutes && eventStartMinutes < columnEndMinutes) {
      leftOffset = ((eventStartMinutes - columnStartMinutes) / minutesPerColumn) * 100
    } // Width Calculation - simple approach for merged events
    let width = 0
    let spanColumns = 1

    if (event.isMerged) {
      // For merged events, calculate width based on total duration
      // Each time slot is typically 60 minutes
      const slotDurationMinutes = 60
      const slotsSpanned = Math.ceil(eventDuration / slotDurationMinutes)

      // Width should be proportional to the number of slots spanned
      width = (eventDuration / minutesPerColumn) * 100
      spanColumns = slotsSpanned

      // If the event starts exactly at column start, no offset needed
      if (eventStartMinutes === columnStartMinutes) {
        leftOffset = 0
      }
    } else {
      // Original simple logic for non-merged events
      width = (eventDuration / minutesPerColumn) * 100
      width = Math.min(width, 100) // Limit to single column
      spanColumns = 1
    }

    return {
      left: `${leftOffset}%`,
      width: `${width}%`,
      spanColumns: spanColumns,
    }
  }

  const handleSlotDelete = (event: any) => {
    Swal.fire({
      title: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_DELETION_TITLE'}),
      text: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_DELETION_DESC'}),
      icon: 'question',
      showCancelButton: true,
      cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
      confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading state
        Swal.fire({
          title: intl.formatMessage({id: 'GENERAL.DELETING'}),
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading()
          },
        })

        // Add a small delay to ensure loading state is visible
        setTimeout(() => {
          setDeleteLoading(true)
          // Generate a temporary ID to identify this change
          const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

          // Add the deleted event to the pendingChanges buffer
          setPendingChanges((prev) => [
            ...prev,
            {
              tempId,
              changeType: 'delete',
              event: event,
            },
          ])
          setRedoStack([]) // Clear redo stack on new action

          setDeleteLoading(false)
          Swal.close()
          toast.success('Delete action added to pending changes')
        }, 500) // Add a small delay to show loading state
      }
    })
  }

  // Modify handleDragStart to detect resize handles
  const handleDragStart = (event: any) => {
    const {active} = event
    if (active.data.current?.type === 'resize') {
      setActiveResize({
        direction: active.data.current.direction,
        event: active.data.current.event,
      })
    } else {
      if (!editMode) return
      setActiveEvent(active.data.current)
      setDraggedEvent(active.data.current)
    }
  }

  // Modify handleDragEnd to handle resize actions
  const handleDragEnd = (event: any) => {
    const {active: activeItem, over: overItem} = event

    // Handle resize actions first
    if (activeItem.data.current?.type === 'resize') {
      const direction = activeItem.data.current.direction
      const eventToResize = activeItem.data.current.event
      const targetCell = overItem?.data.current

      if (!targetCell || targetCell.type !== 'cell' || !targetCell.providesTime) {
        setActiveResize(null)
        return
      }

      const newTime = direction === 'left' ? targetCell.startTime : targetCell.endTime
      const currentStart = timeToMinutes(eventToResize.startTime)
      const currentEnd = timeToMinutes(eventToResize.endTime)
      const proposedTime = timeToMinutes(newTime)

      if (
        (direction === 'left' && proposedTime >= currentEnd) ||
        (direction === 'right' && proposedTime <= currentStart)
      ) {
        toast.error('Invalid time adjustment')
        setActiveResize(null)
        return
      }

      const updatedEvent = {
        ...eventToResize,
        startTime: direction === 'left' ? newTime : eventToResize.startTime,
        endTime: direction === 'right' ? newTime : eventToResize.endTime,
      }

      const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      setPendingChanges((prev) => [
        ...prev,
        {
          tempId,
          changeType: 'update',
          previousEvent: eventToResize,
          event: updatedEvent,
        },
      ])
      setRedoStack([]) // Clear redo stack on new action

      toast.success('Time adjusted. Changes pending.')
      setActiveResize(null)
      return
    }

    // Existing drag-and-drop logic for moving events
    if (!editMode) return

    if (!overItem) {
      setActiveEvent(null)
      setDraggedEvent(null)
      return
    }

    const activeEvent = activeItem.data.current // The event being dragged
    const targetCellData = overItem.data.current // The data from the droppable cell

    if (!activeEvent || !targetCellData || targetCellData.type !== 'cell') {
      setActiveEvent(null)
      setDraggedEvent(null)
      return
    }

    // Store the original event data for the pending change
    const previousEvent = {...activeEvent}

    // Create updated event with new position based on target cell's provided data
    const updatedEvent = {...activeEvent}
    let changed = false

    if (targetCellData.providesDay && updatedEvent.day !== targetCellData.day) {
      updatedEvent.day = targetCellData.day
      changed = true
    }

    if (
      targetCellData.providesTime &&
      (updatedEvent.startTime !== targetCellData.startTime ||
        updatedEvent.endTime !== targetCellData.endTime)
    ) {
      updatedEvent.startTime = targetCellData.startTime
      updatedEvent.endTime = targetCellData.endTime
      changed = true
    }

    if (targetCellData.providesRoom && updatedEvent.roomName !== targetCellData.roomIdentifier) {
      updatedEvent.roomName = targetCellData.roomIdentifier
      changed = true
    }

    // If no relevant properties were changed by the drop, do nothing further
    if (!changed) {
      setActiveEvent(null)
      setDraggedEvent(null)
      return
    }

    // Check for clash in the target cell
    const {rowValues, subRowValues, columnValues, grid} = getFilteredData()
    // Find the row/subrow/column indices for the target cell
    let targetRowIdx = rowValues.indexOf(
      targetCellData.providesDay && rows === 'day'
        ? targetCellData.day
        : targetCellData.providesRoom && rows === 'roomId'
          ? targetCellData.roomIdentifier
          : targetCellData.providesTime && rows === 'timeSlot'
            ? `${targetCellData.startTime} - ${targetCellData.endTime}`
            : null
    )
    let targetSubRowIdx = subRowValues.indexOf(
      targetCellData.providesDay && subRows === 'day'
        ? targetCellData.day
        : targetCellData.providesRoom && subRows === 'roomId'
          ? targetCellData.roomIdentifier
          : targetCellData.providesTime && subRows === 'timeSlot'
            ? `${targetCellData.startTime} - ${targetCellData.endTime}`
            : null
    )
    let targetColIdx = columnValues.indexOf(
      targetCellData.providesDay && columns === 'day'
        ? targetCellData.day
        : targetCellData.providesRoom && columns === 'room'
          ? targetCellData.roomIdentifier
          : targetCellData.providesTime && columns === 'timeSlot'
            ? `${targetCellData.startTime} - ${targetCellData.endTime}`
            : null
    )
    // Fallback to 0 if not found
    if (targetRowIdx < 0) targetRowIdx = 0
    if (targetSubRowIdx < 0) targetSubRowIdx = 0
    if (targetColIdx < 0) targetColIdx = 0

    // Check if the target cell is occupied
    let isClash = false
    if (
      grid[targetRowIdx] &&
      grid[targetRowIdx][targetSubRowIdx] &&
      grid[targetRowIdx][targetSubRowIdx][targetColIdx] &&
      grid[targetRowIdx][targetSubRowIdx][targetColIdx].length > 0
    ) {
      isClash = true
    }

    // If clash, find next empty slot to the right of the target position
    if (isClash) {
      let found = false
      // Start searching from the target column index + 1 (to the right)
      for (let colIdx = targetColIdx + 1; colIdx < columnValues.length; colIdx++) {
        if (
          grid[targetRowIdx] &&
          grid[targetRowIdx][targetSubRowIdx] &&
          grid[targetRowIdx][targetSubRowIdx][colIdx] &&
          grid[targetRowIdx][targetSubRowIdx][colIdx].length === 0
        ) {
          // Found empty slot to the right
          found = true
          // Update event's time/column info to this slot
          if (columns === 'timeSlot') {
            const slot = columnValues[colIdx].split(' - ')
            updatedEvent.startTime = slot[0]
            updatedEvent.endTime = slot[1]
          } else if (columns === 'day') {
            updatedEvent.day = columnValues[colIdx]
          } else if (columns === 'room') {
            updatedEvent.roomName = columnValues[colIdx]
          }
          break
        }
      }

      // If no empty slot found to the right, search from the beginning (fallback)
      if (!found) {
        for (let colIdx = 0; colIdx < targetColIdx; colIdx++) {
          if (
            grid[targetRowIdx] &&
            grid[targetRowIdx][targetSubRowIdx] &&
            grid[targetRowIdx][targetSubRowIdx][colIdx] &&
            grid[targetRowIdx][targetSubRowIdx][colIdx].length === 0
          ) {
            // Found empty slot to the left as fallback
            found = true
            // Update event's time/column info to this slot
            if (columns === 'timeSlot') {
              const slot = columnValues[colIdx].split(' - ')
              updatedEvent.startTime = slot[0]
              updatedEvent.endTime = slot[1]
            } else if (columns === 'day') {
              updatedEvent.day = columnValues[colIdx]
            } else if (columns === 'room') {
              updatedEvent.roomName = columnValues[colIdx]
            }
            break
          }
        }
      }

      if (!found) {
        toast.error('No empty slot available in this row.')
        setActiveEvent(null)
        setDraggedEvent(null)
        return
      }
    }

    // Generate a temporary ID to identify this change
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Add the updated event to the pendingChanges buffer
    setPendingChanges((prev) => [
      ...prev,
      {
        tempId,
        changeType: 'update',
        previousEvent: previousEvent,
        event: updatedEvent,
      },
    ])
    setRedoStack([]) // Clear redo stack on new action

    // Reset active and dragged event
    setActiveEvent(null)
    setDraggedEvent(null)

    toast.success('Event update added to pending changes')
  }

  const handleDragOver = (event: any) => {
    // Optional: Add visual feedback during drag
  }

  // Add a function to check if an event has failed constraints
  const getFailedConstraintForEvent = (event: any) => {
    if (!failedConstraints || failedConstraints.length === 0) return null

    return failedConstraints.find((failure) => {
      // Primary match: if the failure object has an ID that matches the event's original ID
      if (
        failure.id &&
        event.id &&
        failure.id === event.id &&
        (!event.isPending || (event.isPending && typeof event.id === 'number'))
      ) {
        return true
      }

      const teacherMatch =
        (failure.teacherId && event.teacher_id === failure.teacherId) ||
        (failure.teacher_id && event.teacher_id === failure.teacher_id) || // from subjectFailed structure
        (failure._rule_teacherId && event.teacher_id === failure._rule_teacherId)

      const dayMatch =
        (failure.day && String(event.day) === String(failure.day)) ||
        (failure._rule_day && String(event.day) === String(failure._rule_day))

      const timeMatch =
        event.startTime &&
        event.endTime &&
        ((failure.startTime &&
          failure.endTime &&
          event.startTime === failure.startTime &&
          event.endTime === failure.endTime) ||
          (failure._rule_startTime &&
            failure._rule_endTime &&
            event.startTime === failure._rule_startTime &&
            event.endTime === failure._rule_endTime) ||
          (failure.schedule_start && // For 'Availability' rule's direct failed array items
            failure.schedule_end &&
            event.startTime === failure.schedule_start &&
            event.endTime === failure.schedule_end))

      if (teacherMatch && dayMatch && timeMatch) {
        const classMatch =
          !failure.classId ||
          (failure.classId && event.classId === failure.classId) ||
          !failure._rule_classId ||
          (failure._rule_classId && event.classId === failure._rule_classId)
        const subjectMatch =
          !failure.subjectId ||
          (failure.subjectId && event.subjectId === failure.subjectId) ||
          !failure._rule_subjectId ||
          (failure._rule_subjectId && event.subjectId === failure._rule_subjectId)

        if (classMatch && subjectMatch) return true
      }

      // Match for Course Allocation "Rule" issues
      if (failure._failureSource === 'Course Allocation Rule') {
        const subjectIdMatch = failure.subjectId && event.subjectId === failure.subjectId
        const classIdMatch = failure.classId && event.classId === failure.classId
        const teacherInvolved = failure.teacherId && event.teacher_id === failure.teacherId // Course rules are often teacher-specific

        if (subjectIdMatch && classIdMatch && teacherInvolved) return true
      }

      // Match for subjectFailed items from Course Allocation
      if (failure._failureSource === 'Subject Allocation Failure') {
        // These failures are specific events. `id` match is preferred (handled above).
        // Fallback to detailed property matching if IDs don't align (e.g. pending event vs. backend failure)
        const subjectIdMatchSF = failure.subjectId && event.subjectId === failure.subjectId
        const classIdMatchSF = failure.classId && event.classId === failure.classId
        const teacherIdMatchSF = failure.teacher_id && event.teacher_id === failure.teacher_id
        const dayMatchSF = failure.day && String(event.day) === String(failure.day)
        const startTimeMatchSF = failure.startTime && event.startTime === failure.startTime
        // endTime might also be relevant but often not present in `subjectFailed` items from backend.

        if (
          subjectIdMatchSF &&
          classIdMatchSF &&
          teacherIdMatchSF &&
          dayMatchSF &&
          startTimeMatchSF
        ) {
          return true
        }
      }

      // Match for other general constraint failures based on available fields in the failure object
      // This is a broader match if specific _failureSource types aren't hit.
      if (
        !failure._failureSource ||
        failure._failureSource === 'Subcategory Overall Status' ||
        failure._failureSource.startsWith('Constraint Rule for')
      ) {
        // For these, a combination of teacher, day, and time is the most common identifier for a slot.
        // If class/subject are also in the failure, they should also match.
        if (teacherMatch && dayMatch && timeMatch) {
          const classContextMatch =
            !failure.classId || (failure.classId && event.classId === failure.classId)
          const subjectContextMatch =
            !failure.subjectId || (failure.subjectId && event.subjectId === failure.subjectId)
          if (classContextMatch && subjectContextMatch) return true
        }
      }

      return false
    })
  }

  // Add a more detailed function to get tooltip content for a constraint failure
  const getFailedConstraintTooltip = (failure: any) => {
    if (!failure) return {message: ''}

    let typeName = 'a specific constraint' // Default if no specific type can be determined

    if (failure._subcategoryName) {
      // Ideal case: _subcategoryName is directly provided on the failure object
      typeName = failure._subcategoryName
    } else if (failure._failureSource) {
      // Fallback: try to parse from _failureSource
      if (failure._failureSource.startsWith('Constraint Rule for ')) {
        typeName = failure._failureSource.substring('Constraint Rule for '.length)
      } else if (failure._failureSource === 'Course Allocation Rule') {
        typeName = 'Course Allocation'
      } else if (failure._failureSource === 'Subject Allocation Failure') {
        // This is a specific type of failure, often within the "Course Allocation" subcategory.
        // "Subject Allocation" itself can be considered the type here.
        typeName = 'Subject Allocation'
      } else if (failure._failureSource === 'Subcategory Overall Status' && failure.name) {
        // For overall status failures, 'failure.name' should hold the subcategory name
        typeName = failure.name
      } else if (failure._failureSource) {
        // If _failureSource doesn't match known patterns but exists, use it.
        // This might be the subcategory name itself or another descriptor.
        typeName = failure._failureSource
      }
    } else if (failure.name) {
      // General fallback if only 'failure.name' is available (e.g. if it represents the subcategory name)
      typeName = failure.name
    }

    const message = `Failed Constraint from Subcategory: '${typeName}'.`
    return {message: message.trim()}
  }

  // Update DraggableEvent component to display an enhanced tooltip
  interface DraggableEventProps {
    event: any
    editMode: boolean
    left: string
    width: string
    top?: string
    getSubjectColor: (subjectName: string) => string
    getClassColor: (className: string) => string
    handleOpenEventDetails: (event: any, anchorElement: any) => void
    handleSlotDelete: (event: any) => void
    columnsType: string
    filters: any
  }

  const DraggableEvent: React.FC<DraggableEventProps> = ({
    event,
    editMode,
    left,
    width,
    top = '0',
    getSubjectColor,
    getClassColor,
    handleOpenEventDetails,
    handleSlotDelete,
    columnsType,
    filters,
  }) => {
    const {attributes, listeners, setNodeRef, isDragging} = useDraggable({
      id: `event-${event.id}`,
      data: {...event, type: 'event'},
      disabled: !editMode,
    })

    const failure = getFailedConstraintForEvent(event)
    const tooltipInfo = failure ? getFailedConstraintTooltip(failure) : {title: '', message: ''}

    const [showConstraintPopup, setShowConstraintPopup] = useState(false)
    const [popupPosition, setPopupPosition] = useState({x: 0, y: 0})
    const eventDivRef = useRef<HTMLDivElement | null>(null)

    const handleMouseEnterOnEvent = () => {
      if (failure && eventDivRef.current) {
        const rect = eventDivRef.current.getBoundingClientRect() // Viewport-relative coordinates
        const popupWidth = 280 // Approximate width of the popup from CSS
        const popupHeight = 120 // Approximate height of the popup
        const offset = 10 // Desired space between event and popup

        let yPos = rect.top // Initial Y: align with event's top (viewport-relative)
        let xPos = rect.right + offset // Attempt to position to the right of the event

        // Check if popup goes off the right edge of the viewport
        if (xPos + popupWidth > window.innerWidth) {
          // If yes, try to position it to the left of the event
          xPos = rect.left - popupWidth - offset
        }

        // Check if popup (after potentially moving to left) goes off the left edge of the viewport
        if (xPos < 0) {
          xPos = offset // Position at the left edge of the viewport as a fallback
          // Special case: if positioning left/right is not viable (e.g., event is too wide or viewport too narrow)
          // try positioning below the event.
          if (
            rect.right + offset + popupWidth > window.innerWidth &&
            rect.left - popupWidth - offset < 0
          ) {
            yPos = rect.bottom + offset // Position below the event
            xPos = rect.left // Align with event's left edge
            // Ensure it doesn't overflow right when positioned below
            if (xPos + popupWidth > window.innerWidth) {
              xPos = window.innerWidth - popupWidth - offset
            }
            // Final check for left overflow when below, stick to edge
            if (xPos < 0) xPos = offset
          }
        }

        // Adjust yPos to prevent going off the top or bottom of the viewport
        if (yPos + popupHeight > window.innerHeight) {
          // If too low, position it so its bottom aligns with viewport bottom edge (minus offset)
          yPos = window.innerHeight - popupHeight - offset
        }
        if (yPos < 0) {
          // If too high, position it at the top of the viewport (plus offset)
          yPos = offset
        }

        setPopupPosition({x: xPos, y: yPos})
        setShowConstraintPopup(true)
      }
    }

    const handleMouseLeaveOnEvent = () => {
      setShowConstraintPopup(false)
    }

    const ResizeHandle = ({direction}: {direction: string}) => {
      const {
        attributes: handleAttrs,
        listeners: handleListeners,
        setNodeRef: handleRef,
      } = useDraggable({
        id: `resize-${direction}-${event.id}`,
        data: {
          type: 'resize',
          direction,
          event: event,
        },
        disabled: !editMode || columnsType !== 'timeSlot',
      })

      return (
        <div
          ref={handleRef}
          {...handleListeners}
          {...handleAttrs}
          style={{
            position: 'absolute',
            [direction]: direction === 'left' ? 0 : 'auto',
            right: direction === 'right' ? 0 : 'auto',
            top: 0,
            width: '8px',
            height: '100%',
            cursor: 'col-resize',
            backgroundColor: 'rgba(255, 255, 255, 0.2)',
            zIndex: 4,
            transition: 'background-color 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.4)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)'
          }}
          onClick={(e) => e.stopPropagation()}
        />
      )
    }

    const isTimeSlotView = columnsType === 'timeSlot'
    const isPending = event.isPending === true
    const isMerged = event.isMerged === true

    return (
      <>
        <div
          ref={(node) => {
            setNodeRef(node) // dnd-kit needs this
            eventDivRef.current = node // For popup positioning
          }}
          {...(editMode ? {...listeners, ...attributes} : {})}
          onMouseEnter={handleMouseEnterOnEvent}
          onMouseLeave={handleMouseLeaveOnEvent}
          onClick={(e) => handleOpenEventDetails(event, e.currentTarget)}
          // title={failure ? tooltipInfo.message : undefined} // Removed to use custom popup
          style={{
            cursor: editMode ? (isTimeSlotView ? 'move' : 'grab') : 'pointer',
            position: 'absolute',
            left: left,
            top: top,
            width: width,
            backgroundColor: getSubjectColor(event.subjectName),
            borderRadius: '6px',
            color: '#fff',
            fontSize: '12px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            height: '45px', // Standard height
            overflow: isMerged ? 'visible' : 'hidden', // Only allow spanning for merged events
            zIndex: isDragging ? 5 : isMerged ? 2 : 1, // Higher z-index only for merged events
            boxShadow: isDragging
              ? '0px 5px 10px rgba(0, 0, 0, 0.3)'
              : '0px 2px 4px rgba(0, 0, 0, 0.2)',
            padding: '2px',
            outline: isPending ? '2px dashed #ffc107' : editMode ? '2px dashed #FFA800' : 'none',
            opacity: isDragging ? 0.7 : 1,
            transform: isDragging ? 'scale(1.05)' : 'scale(1)',
            transition: 'transform 0.2s, box-shadow 0.2s, opacity 0.2s',
            animation: editMode
              ? isPending
                ? 'pulse-border 1.5s infinite, jiggle 0.3s infinite'
                : 'jiggle 0.3s infinite'
              : isPending
                ? 'pulse-border 1.5s infinite'
                : 'none',
            userSelect: 'none',
            pointerEvents: 'auto', // Ensure events are clickable
          }}
          className={`${editMode ? 'empty-cell-hover' : ''} ${isPending ? 'pending-event' : ''}`}
        >
          {/* Failed constraint indicator - simple triangle */}
          {failure && <div className='constraint-badge' />}

          {/* Pending badge */}
          {isPending && (
            <div
              style={{
                position: 'absolute',
                top: '-4px',
                left: '-4px',
                backgroundColor: '#ffc107',
                color: '#000',
                borderRadius: '4px',
                padding: '0px 3px',
                fontSize: '7px',
                fontWeight: 'bold',
                zIndex: 3,
                boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
              }}
            >
              NEW
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              top: '4px',
              left: '3px',
              backgroundColor: getClassColor(event.className),
              borderRadius: '50%',
              width: '8px',
              height: '8px',
            }}
          ></div>

          <span style={{fontWeight: 'bold', fontSize: '10px'}}>{event.subjectName}</span>

          {/* Display different information based on filter combinations */}

          {/* Display different information based on filter combinations */}
          {(() => {
            // Always show subject name above (already shown)

            // Priority: When a specific class is selected (class-wise view), show teacher name
            if (selectedClass && selectedClass !== '') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Priority: When a specific teacher is selected (teacher-wise view), show class name
            if (selectedTeacher && selectedTeacher !== '') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 1: Rows=Days, SubRows=Rooms
            if (filters.rows === 'day' && filters.subRows === 'roomId') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                </>
              )
            }

            // Case 2: Rows=Days, SubRows=Classes
            else if (filters.rows === 'day' && filters.subRows === 'className') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 3: Rows=Days, SubRows=Teachers
            else if (filters.rows === 'day' && filters.subRows === 'teacherName') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 4: Rows=Teachers, SubRows=Days
            else if (filters.rows === 'teacherName' && filters.subRows === 'day') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 5: Rows=Teachers, SubRows=Rooms
            else if (filters.rows === 'teacherName' && filters.subRows === 'roomId') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                </>
              )
            }

            // Case 6: Rows=Classes, SubRows=Rooms
            else if (filters.rows === 'className' && filters.subRows === 'roomId') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                </>
              )
            }

            // Case 7: Rows=Teachers, SubRows=Classes
            else if (filters.rows === 'teacherName' && filters.subRows === 'className') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 8: Rows=Rooms, SubRows=Classes
            else if (filters.rows === 'roomId' && filters.subRows === 'className') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                </>
              )
            }

            // Case 9: Rows=Classes, SubRows=Days
            else if (filters.rows === 'className' && filters.subRows === 'day') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 10: Rows=Classes, SubRows=Teachers
            else if (filters.rows === 'className' && filters.subRows === 'teacherName') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                </>
              )
            }

            // Case 11: Rows=Rooms, SubRows=Days (NEW)
            else if (filters.rows === 'roomId' && filters.subRows === 'day') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                </>
              )
            }

            // Case 12: Rows=Rooms, SubRows=Teachers (NEW)
            else if (filters.rows === 'roomId' && filters.subRows === 'teacherName') {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>{event.className}</span>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    Day: {dayMapping[event.day as keyof typeof dayMapping]}
                  </span>
                </>
              )
            }

            // Default case - fallback to original behavior
            else {
              return (
                <>
                  <span style={{fontSize: '8px', opacity: 0.8}}>
                    {filters.subRows === 'className' ? event.teacherName : event.className}
                  </span>
                  {filters.subRows !== 'roomId' ? (
                    <span style={{fontSize: '8px', opacity: 0.8}}>Room: {event.roomName}</span>
                  ) : (
                    <span style={{fontSize: '8px', opacity: 0.8}}>{event.teacherName}</span>
                  )}
                </>
              )
            }
          })()}

          {/* Add resize handles when in edit mode and timeSlot view */}
          {editMode && isTimeSlotView && (
            <>
              <ResizeHandle direction='left' />
              <ResizeHandle direction='right' />
            </>
          )}

          {/* Show minus icon when in edit mode */}
          {editMode && (
            <div
              style={{
                position: 'absolute',
                top: '2px',
                right: '2px',
                backgroundColor: '#f64e60',
                color: 'white',
                borderRadius: '50%',
                width: '16px',
                height: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                zIndex: 2,
              }}
              onClick={(e) => {
                e.stopPropagation()
                handleSlotDelete(event)
              }}
            >
              <div style={{fontSize: '10px', fontWeight: 'bold', lineHeight: 1}}>-</div>
            </div>
          )}
        </div>
        {showConstraintPopup && failure && (
          <div
            className='constraint-popup'
            style={{
              position: 'fixed', // Use fixed for viewport-relative positioning
              left: `${popupPosition.x}px`,
              top: `${popupPosition.y}px`,
              zIndex: 1050, // Ensure it's above most other elements, including modals if any are z-index 1040
            }}
          >
            <div className='constraint-popup-header'>
              <svg
                xmlns='http://www.w3.org/2000/svg'
                width='16'
                height='16'
                fill='currentColor'
                className='bi bi-exclamation-triangle-fill'
                viewBox='0 0 16 16'
                style={{marginRight: '8px', color: 'white', flexShrink: 0}}
              >
                <path d='M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767L8.982 1.566zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2' />
              </svg>
              Constraint Violation
            </div>
            <div className='constraint-popup-body'>{tooltipInfo.message}</div>
            {failure._failureSource && failure._failureSource !== 'Subcategory Overall Status' && (
              <div className='constraint-popup-footer'>
                Source: {failure._failureSource.replace('Constraint Rule for ', '')}
              </div>
            )}
          </div>
        )}
      </>
    )
  } // Create a droppable cell component
  const DroppableCell: React.FC<{
    children: React.ReactNode
    rowValue: any
    subRowValue: any
    columnValue: any
    onClick: () => void
    editMode: boolean
    filters: any
    isDayEndRow?: boolean
  }> = ({
    children,
    rowValue,
    subRowValue,
    columnValue,
    onClick,
    editMode,
    filters,
    isDayEndRow = false,
  }) => {
    const {isOver, setNodeRef} = useDroppable({
      id: `cell-${rowValue}-${subRowValue}-${columnValue}`,
      data: (() => {
        const data: any = {type: 'cell'}
        const {rows, subRows, columns} = filters

        // Determine Day
        if (rows === 'day') {
          data.day = parseInt(rowValue)
          data.providesDay = true
        } else if (subRows === 'day' && subRows && subRowValue !== 'default') {
          data.day = parseInt(subRowValue)
          data.providesDay = true
        } else if (columns === 'day') {
          data.day = parseInt(columnValue)
          data.providesDay = true
        } else {
          data.providesDay = false
        }

        // Determine Time
        if (columns === 'timeSlot') {
          const parts = columnValue.split(' - ')
          data.startTime = parts[0]
          data.endTime = parts[1]
          data.providesTime = true
        } else if (rows === 'timeSlot') {
          const parts = rowValue.split(' - ')
          data.startTime = parts[0]
          data.endTime = parts[1]
          data.providesTime = true
        } else if (subRows === 'timeSlot' && subRows && subRowValue !== 'default') {
          const parts = subRowValue.split(' - ')
          data.startTime = parts[0]
          data.endTime = parts[1]
          data.providesTime = true
        } else {
          data.providesTime = false
        }

        // Determine Room (roomIdentifier will hold the room name)
        if (rows === 'roomId') {
          // 'roomId' filter key means it's displaying room names
          data.roomIdentifier = rowValue
          data.providesRoom = true
        } else if (subRows === 'roomId' && subRows && subRowValue !== 'default') {
          data.roomIdentifier = subRowValue
          data.providesRoom = true
        } else if (columns === 'room') {
          // 'room' filter key
          data.roomIdentifier = columnValue
          data.providesRoom = true
        } else {
          data.providesRoom = false
        }
        return data
      })(),
      disabled: !editMode,
    })

    // Check if this cell is empty (has no child events)
    const isEmpty = React.Children.count(children) === 0

    // Determine if this cell is at the end of a day
    const isDayEnd = () => {
      const {rows, subRows, columns} = filters

      // If columns represent days, check if it's a day boundary (each day needs a border)
      if (columns === 'day') {
        // Each day (1,2,3,4,5) should have a right border
        return true // Add border to every day column
      }

      // If subRows represent days, check for day boundaries
      if (subRows === 'day') {
        // Each day should have a bottom border
        return true // Add border to every day subrow
      }

      return false
    } // Get the border style - consistent borders for all cells
    const getBorderStyle = () => {
      const {rows, subRows, columns} = filters

      // Calculate height based on number of events in this cell
      const eventCount = React.Children.count(children)
      const minHeight = 50

      // For Days as rows and Rooms as subrows, maintain consistent height across all room cells in the same day
      let dynamicHeight = minHeight
      if (rows === 'day' && subRows === 'roomId') {
        // Set a fixed height for all room cells to ensure consistency
        dynamicHeight = 50 // Fixed height for room cells when Days-Rooms combination
      } else {
        dynamicHeight = Math.max(minHeight, eventCount * 50)
      }

      const style: any = {
        position: 'relative',
        border: `1px solid ${themeColors.cellBorder}`,
        minWidth: '160px',
        padding: '5px',
        height: `${dynamicHeight}px`,
        cursor: editMode && isEmpty ? 'pointer' : 'default',
        backgroundColor: isOver && editMode ? 'rgba(76, 168, 255, 0.2)' : 'transparent',
        transition: 'all 0.2s ease',
        borderCollapse: 'collapse',
      }

      // Add consistent right border for day columns
      if (columns === 'day') {
        style.borderRight = `2px solid ${themeColors.dayEndBorder}`
      }

      // Add bottom border for day-end rows
      if (isDayEndRow) {
        style.borderBottom = `2px solid ${themeColors.dayEndBorder}`
      }

      return style
    }

    return (
      <td
        ref={setNodeRef}
        onClick={onClick}
        style={getBorderStyle()}
        className={`${editMode && isEmpty ? 'truly-empty-cell' : ''}`}
      >
        {children}
      </td>
    )
  }

  return (
    <div
      className='scheduling-grid-component'
      ref={(el) => {
        // Create a reference to expose pendingChanges state to other components
        if (el) {
          // Attach the pendingChanges state and setter as a property for external access
          ;(el as any).__pendingChanges = {pendingChanges, setPendingChanges}

          // Also add a method to add changes from external components
          ;(el as any).__pendingChangesHandler = {
            addChange: (change: any) => {
              setPendingChanges((prev) => [...prev, change])
            },
            discardChange: (tempId: any) => {
              setPendingChanges((prev) => prev.filter((change) => change.tempId !== tempId))
            },
          }
        }
      }}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToWindowEdges]}
      >
        <div
          style={{
            overflowX: 'auto',
            overflowY: 'auto',
            maxHeight: '730px',
            position: 'relative',
            border: `1px solid ${themeColors.cellBorder}`,
          }}
        >
          <Table
            bordered
            responsive='sm'
            style={{
              borderColor: themeColors.cellBorder,
              position: 'relative',
              borderCollapse: 'collapse',
              border: `1px solid ${themeColors.cellBorder}`,
            }}
          >
            <thead
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 20,
                backgroundColor: themeColors.headerBg,
              }}
            >
              <tr>
                <th
                  className='border border-gray-300 text-center font-bold sticky left-0 top-0 z-30 bg-[#1F4E79] text-white min-w-[150px] shadow-[2px_0px_3px_rgba(0,0,0,0.1)]'
                  style={{borderColor: themeColors.cellBorder}}
                >
                  {rows === 'roomId' ? 'ROOM' : rows.toUpperCase()}
                </th>
                {subRows && subRows !== '' && subRows !== null && subRows !== undefined && (
                  <th
                    className='border border-gray-300 text-center font-bold sticky left-[150px] top-0 z-25 min-w-[150px] bg-[#1F4E79] text-white shadow-[2px_0px_3px_rgba(0,0,0,0.1)]'
                    style={{borderColor: themeColors.cellBorder}}
                  >
                    {subRows === 'roomId' ? 'ROOM' : subRows.toUpperCase()}
                  </th>
                )}
                {columnValues.map((column, idx) => {
                  // For day columns, add consistent right border
                  const columnStyle = {
                    borderRight:
                      columns === 'day'
                        ? `2px solid ${themeColors.dayEndBorder}`
                        : `1px solid ${themeColors.cellBorder}`,
                    borderColor: themeColors.cellBorder,
                  }

                  return (
                    <th
                      key={idx}
                      className='p-1 border text-center bg-[#1F4E79] z-5 text-white min-w-[160px] sticky top-0'
                      style={{
                        ...columnStyle,
                        borderColor: themeColors.cellBorder,
                      }}
                    >
                      {columns === 'timeSlot' ? (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            width: '100%',
                            paddingTop: '5px',
                            paddingBottom: '5px',
                            position: 'relative', // Position relative for absolute positioning                            height: showIntervals ? '55px' : '30px', // Adjust height based on intervals visibility
                          }}
                        >
                          {/* Time Label centered on left border */}
                          <div
                            style={{
                              fontSize: '15px',
                              color: themeColors.headerText,
                              lineHeight: '1',
                              position: 'absolute', // Position absolute to control exact placement
                              left: '0', // Align with left edge
                              transform: 'translateX(-50%)', // Center on the border line
                              top: showIntervals ? '5px' : '30%', // Position at top if showing intervals, center if not
                              marginTop: showIntervals ? '0' : '-10px', // Adjust vertical centering when not showing intervals
                              marginLeft: '12px',
                              height: '20px',
                              backgroundColor: themeColors.headerBg || '#1F4E79', // Match background to hide border behind text
                              padding: '4px 4px', // Small padding around text to hide the border
                              zIndex: 2, // Ensure text appears above the border
                            }}
                          >
                            {extractStartTime(column)}
                          </div>
                          {showIntervals && (
                            <div
                              style={{
                                width: '110%',
                                position: 'relative',
                                height: '25px', // Height for markers container
                                marginTop: '20px', // Moved up interval lines by reducing marginTop
                              }}
                            >
                              {[10, 20, 30, 40, 50].map((interval) => (
                                <div
                                  key={interval}
                                  style={{
                                    position: 'absolute',
                                    left: `${(interval / 60) * 100}%`,
                                    transform: 'translateX(-70%)',
                                    fontSize: '10px',
                                    color: themeColors.headerText,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                  }}
                                >
                                  {interval}
                                  <div
                                    style={{
                                      width: '1px',
                                      height: '15px',
                                      backgroundColor: 'rgba(255, 255, 255, 0.5)',
                                      marginTop: '2px',
                                    }}
                                  ></div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : columns === 'day' ? (
                        dayMapping[(idx + 1) as keyof typeof dayMapping]
                      ) : (
                        column
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>{' '}
            <tbody>
              {grid.map((subRowGrid, rowIndex) => {
                // Filter out empty subrows first and get the non-empty indices
                const nonEmptySubRowIndices: number[] = []
                subRowGrid.forEach((row, index) => {
                  const isEmptySubRow = row.every((cell) => cell.length === 0)
                  if (!isEmptySubRow) {
                    nonEmptySubRowIndices.push(index)
                  }
                }) // If no non-empty subrows, skip this entire row group
                if (nonEmptySubRowIndices.length === 0) return null

                return (
                  <React.Fragment key={rowIndex}>
                    {nonEmptySubRowIndices.map((originalSubRowIndex, displayIndex) => {
                      const row = subRowGrid[originalSubRowIndex]
                      const isLastSubRow = displayIndex === nonEmptySubRowIndices.length - 1
                      const isDayEndRow = (rows === 'day' && isLastSubRow) || subRows === 'day'

                      return (
                        <tr key={originalSubRowIndex} className={isDayEndRow ? 'day-end-row' : ''}>
                          {displayIndex === 0 && (
                            <td
                              style={{
                                border: `1px solid ${themeColors.cellBorder}`,
                                borderBottom:
                                  rows === 'day'
                                    ? `2px solid ${themeColors.dayEndBorder}`
                                    : `1px solid ${themeColors.cellBorder}`,
                                fontWeight: 'bold',
                                backgroundColor: themeColors.stickyColumnBg,
                                verticalAlign: 'middle',
                                position: 'sticky',
                                left: 0,
                                zIndex: 15,
                                minWidth: '150px',
                                textAlign: 'center',
                                color: themeColors.stickyColumnText,
                                boxShadow: '2px 0px 3px rgba(0,0,0,0.1)',
                              }}
                              rowSpan={nonEmptySubRowIndices.length}
                            >
                              <div>
                                {rows === 'day'
                                  ? dayMapping[rowValues[rowIndex] as keyof typeof dayMapping]
                                  : rowValues[rowIndex]}
                              </div>
                              {rows === 'day' && dailyCounts && (
                                <div style={{marginTop: '5px'}} className='slot-count-display'>
                                  <span
                                    className='badge badge-light-primary'
                                    style={{padding: '0.5em 0.75em', fontSize: '0.9rem'}}
                                  >
                                    {dailyCounts[rowValues[rowIndex]] || 0} Slots
                                  </span>
                                </div>
                              )}
                            </td>
                          )}
                          {subRows &&
                            subRows !== '' &&
                            subRows !== null &&
                            subRows !== undefined && (
                              <td
                                style={{
                                  fontStyle: 'italic',
                                  border: `1px solid ${themeColors.cellBorder}`,
                                  borderBottom: isDayEndRow
                                    ? `2px solid ${themeColors.dayEndBorder}`
                                    : `1px solid ${themeColors.cellBorder}`,
                                  fontWeight: 'bold',
                                  backgroundColor: themeColors.stickyColumnBg,
                                  position: 'sticky',
                                  left: '150px',
                                  zIndex: 10,
                                  minWidth: '150px',
                                  textAlign: 'center',
                                  fontSize: '12px',
                                  color: themeColors.stickyColumnText,
                                  boxShadow: '2px 0px 3px rgba(0,0,0,0.1)',
                                }}
                              >
                                {subRows === 'day'
                                  ? dayMapping[
                                      subRowValues[originalSubRowIndex] as keyof typeof dayMapping
                                    ]
                                  : subRowValues[originalSubRowIndex]}
                              </td>
                            )}
                          {row.map((cell, colIndex) => (
                            <DroppableCell
                              key={colIndex}
                              rowValue={rowValues[rowIndex]}
                              subRowValue={subRowValues[originalSubRowIndex]}
                              columnValue={columnValues[colIndex]}
                              onClick={() => {
                                if (cell.length === 0) {
                                  // Only trigger for empty cells
                                  handleEmptyCellClick(
                                    rowValues[rowIndex],
                                    subRowValues[originalSubRowIndex],
                                    columnValues[colIndex]
                                  )
                                }
                              }}
                              editMode={editMode}
                              filters={{rows, subRows, columns}}
                              isDayEndRow={isDayEndRow}
                            >
                              {cell.map((event, eventIndex) => {
                                const eventKey = `${event.id}-${rowIndex}-${originalSubRowIndex}`

                                if (visitedCells.has(eventKey)) return null // Prevent duplicate rendering

                                const {left, width} = getEventGridPosition(
                                  event,
                                  columnValues[colIndex],
                                  colIndex,
                                  columnValues
                                )

                                visitedCells.add(eventKey)

                                // Calculate vertical position for multiple events in the same cell
                                const verticalOffset = eventIndex * 50 // 50px height per event

                                return (
                                  <DraggableEvent
                                    key={eventKey}
                                    event={event}
                                    editMode={editMode}
                                    left={left}
                                    width={width}
                                    top={`${verticalOffset}px`}
                                    getSubjectColor={getSubjectColor}
                                    getClassColor={getClassColor}
                                    handleOpenEventDetails={handleOpenEventDetails}
                                    handleSlotDelete={handleSlotDelete}
                                    columnsType={columns}
                                    filters={filters}
                                  />
                                )
                              })}
                            </DroppableCell>
                          ))}
                        </tr>
                      )
                    })}
                  </React.Fragment>
                )
              })}
            </tbody>
          </Table>
        </div>
        {/* Only show class color indicators when no specific class is selected */}
        {(!selectedClass || selectedClass === '') && (
          <div style={{marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
            {Object.entries(classColors).map(([className, color]) => (
              <div key={className} style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: color as string,
                  }}
                ></div>
                <span style={{fontSize: '12px', fontWeight: 'bold'}}>{className}</span>
              </div>
            ))}
          </div>
        )}

        {/* Drag Overlay for visual feedback during dragging */}
        <DragOverlay>
          {draggedEvent ? (
            <div
              style={{
                backgroundColor: getSubjectColor(draggedEvent.subjectName),
                borderRadius: '6px',
                color: '#fff',
                fontSize: '12px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                height: '45px',
                width: '160px',
                overflow: 'hidden',
                boxShadow: '0px 5px 15px rgba(0, 0, 0, 0.3)',
                padding: '2px',
                outline: '2px dashed #FFA800',
                opacity: 0.8,
                transform: 'scale(1.05)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '4px',
                  left: '3px',
                  backgroundColor: getClassColor(draggedEvent.className),
                  borderRadius: '50%',
                  width: '8px',
                  height: '8px',
                }}
              ></div>
              <span style={{fontWeight: 'bold', fontSize: '10px'}}>{draggedEvent.subjectName}</span>

              {/* Apply same display logic as main events */}
              {(() => {
                // Priority: When a specific class is selected (class-wise view), show teacher name
                if (selectedClass && selectedClass !== '') {
                  return (
                    <>
                      <span style={{fontSize: '8px', opacity: 0.8}}>
                        {draggedEvent.teacherName}
                      </span>
                      <span style={{fontSize: '8px', opacity: 0.8}}>
                        Room: {draggedEvent.roomName}
                      </span>
                    </>
                  )
                }

                // Priority: When a specific teacher is selected (teacher-wise view), show class name
                if (selectedTeacher && selectedTeacher !== '') {
                  return (
                    <>
                      <span style={{fontSize: '8px', opacity: 0.8}}>{draggedEvent.className}</span>
                      <span style={{fontSize: '8px', opacity: 0.8}}>
                        Room: {draggedEvent.roomName}
                      </span>
                    </>
                  )
                }

                // Default logic for other cases
                if (
                  filters.rows === 'day' &&
                  filters.subRows === 'roomId' &&
                  filters.columns === 'timeSlot'
                ) {
                  return (
                    <span style={{fontSize: '8px', opacity: 0.8}}>{draggedEvent.teacherName}</span>
                  )
                } else {
                  return (
                    <>
                      <span style={{fontSize: '8px', opacity: 0.8}}>
                        {filters.subRows === 'className'
                          ? draggedEvent.teacherName
                          : draggedEvent.className}
                      </span>
                      {filters.subRows !== 'roomId' ? (
                        <span style={{fontSize: '8px', opacity: 0.8}}>
                          Room: {draggedEvent.roomName}
                        </span>
                      ) : (
                        <span style={{fontSize: '8px', opacity: 0.8}}>
                          {draggedEvent.teacherName}
                        </span>
                      )}
                    </>
                  )
                }
              })()}
            </div>
          ) : null}
        </DragOverlay>

        <NewEventModal
          show={showNewEventModal}
          onHide={() => setShowNewEventModal(false)}
          initialData={newEventData}
          onSave={handleSaveNewEvent}
        />

        {/* Pending Changes Modal */}
        <PendingChangesModal
          show={showPendingChangesModal}
          onHide={() => setShowPendingChangesModal(false)}
          pendingChanges={pendingChanges}
          onDiscardChange={handleDiscardChange}
          onCommitChanges={() => {
            // Show confirmation dialog before proceeding
            Swal.fire({
              title: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_SAVE_TITLE'}),
              text: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_SAVE_MESSAGE'}),
              icon: 'question',
              showCancelButton: true,
              cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
              confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
            }).then((result) => {
              if (result.isConfirmed) {
                Swal.fire({
                  title: intl.formatMessage({id: 'GENERAL.SAVING'}),
                  allowOutsideClick: false,
                  didOpen: () => {
                    Swal.showLoading()
                  },
                })
                // Process all pending changes in sequence
                const processPendingChanges = async () => {
                  let anyErrors = false

                  // Process each change with a small delay to avoid overloading the API
                  for (const change of pendingChanges) {
                    let payload: any

                    if (change.changeType === 'new') {
                      payload = {...change.event}
                    } else if (change.changeType === 'update') {
                      payload = {
                        ...change.event,
                        update: true,
                      }
                    } else if (change.changeType === 'delete') {
                      payload = {
                        id: change.event.id,
                        delete: true,
                      }
                    }

                    try {
                      // Using a promise to handle API call
                      await new Promise((resolve, reject) => {
                        dispatch(
                          generateTimetable(
                            payload,
                            (res: any) => resolve(res),
                            (err: any) => reject(err)
                          )
                        )
                      })

                      // Wait a short time between requests
                      await new Promise((resolve) => setTimeout(resolve, 300))
                    } catch (error: any) {
                      anyErrors = true
                      toast.error(`Error processing change: ${error.message}`)
                      break
                    }
                  }

                  if (!anyErrors) {
                    toast.success('All changes have been successfully applied')
                    setPendingChanges([])
                    setShowPendingChangesModal(false)
                    onEventAdded() // Refresh the timetable data
                  }
                  Swal.close()
                }

                // Start processing
                processPendingChanges()
              }
            })
          }}
        />
      </DndContext>
    </div>
  )
}
