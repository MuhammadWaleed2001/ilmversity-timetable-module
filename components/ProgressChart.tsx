import * as am5 from '@amcharts/amcharts5'
import * as am5radar from '@amcharts/amcharts5/radar'
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated'
import * as am5xy from '@amcharts/amcharts5/xy'
import {getTenantDomain} from 'common/HelperFunctions'
import {useSocket} from 'common/components/SocketProvider'
import {SocketEventType, logSocketEvent} from 'common/helpers/socketLogger'
import React, {useEffect, useRef, useState} from 'react'
//import {Badge} from 'react-bootstrap'
import {Modal, Spinner} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {getTimetableStatus} from 'setup/redux/Actions/Timetable/timetable'
import {logSocketMessage} from 'setup/redux/Actions/Timetable/timetable'
import socket from 'socket'

// Import the action to log socket messages
import {getCSSVariableValue} from '_metronic/assets/ts/_utils'

interface ProgressChartProps {
  show: boolean
  onHide: () => void
  onComplete?: (versionId?: number) => void
}

interface GetStatusResponse {
  statusCode: number
  message: string
  status: string
  result: Array<{
    queueNumber: number
    processing: number
    generating: number
    validating: number
    finalizing: number
  }>
}

const CATEGORY_COLORS = {
  Processing: '--bs-info',
  'Generating Timetable': '--bs-danger',
  'Validating Constraints': '--bs-primary',
  'Finalizing the Structure': '--bs-success',
} as const

type CategoryType = keyof typeof CATEGORY_COLORS

// Helper function to get current file name and line number from stack trace
const getFileInfo = () => {
  try {
    const error = new Error()
    const stack = error.stack || ''
    const stackLines = stack.split('\n')

    // Look for the first line that mentions our file
    for (let i = 1; i < stackLines.length; i++) {
      const line = stackLines[i]

      // Try multiple regex patterns to handle different stack trace formats
      let match = line.match(/at\s+(.+)\s+\((.+):(\d+):(\d+)\)/)
      if (!match) {
        match = line.match(/at\s+(.+):(\d+):(\d+)/)
      }

      if (match) {
        const filePath = match[2] || match[1]
        const lineNumber = match[3] || match[2]
        const fileName = filePath.split('/').pop() || 'unknown'
        return `${fileName}:${lineNumber}`
      }
    }

    return 'ProgressChart.tsx:unknown'
  } catch (error) {
    console.error('Error getting file info:', error)
    return 'ProgressChart.tsx:unknown'
  }
}

// Define step counts for each category
const TOTAL_STEPS = {
  processing: 4,
  generating: 7,
  validating: 4,
  finalizing: 2,
}

const ProgressChart: React.FC<ProgressChartProps> = ({show, onHide, onComplete}) => {
  const chartRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<am5.Root | null>(null)
  const chartInstance = useRef<am5radar.RadarChart | null>(null)
  const intl = useIntl()
  const dispatch = useDispatch()
  const {joinRoom, leaveRoom} = useSocket()
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastSocketActivityRef = useRef<number>(Date.now())
  const isMountedRef = useRef<boolean>(true)
  const socketActive = useRef<boolean>(true)
  const [isGenerating, setIsGenerating] = useState<boolean>(true)

  // Add counters for socket messages and API calls
  //const [socketMessageCount, setSocketMessageCount] = useState<number>(0)
  //const [apiCallCount, setApiCallCount] = useState<number>(0)

  // Add state to track the current active category
  const [activeCategory, setActiveCategory] = useState<CategoryType>('Processing')

  // Add state to track version_id from socket messages
  const [versionId, setVersionId] = useState<number | null>(null)

  // Add state to track if completion has already been handled
  const [completionHandled, setCompletionHandled] = useState<boolean>(false)

  // Track the current step for each category
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [stepsTracker, setStepsTracker] = useState({
    processing: 0,
    generating: 0,
    validating: 0,
    finalizing: 0,
  })

  const [progressData, setProgressData] = useState([
    {
      category: 'Processing' as CategoryType,
      value: 0,
      full: 100,
      columnSettings: {
        fillOpacity: 1,
        fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Processing'])),
      },
    },
    {
      category: 'Generating Timetable' as CategoryType,
      value: 0,
      full: 100,
      columnSettings: {
        fillOpacity: 1,
        fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Generating Timetable'])),
      },
    },
    {
      category: 'Validating Constraints' as CategoryType,
      value: 0,
      full: 100,
      columnSettings: {
        fillOpacity: 1,
        fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Validating Constraints'])),
      },
    },
    {
      category: 'Finalizing the Structure' as CategoryType,
      value: 0,
      full: 100,
      columnSettings: {
        fillOpacity: 1,
        fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Finalizing the Structure'])),
      },
    },
  ])

  // Set isMountedRef to false on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Reset completion flag when modal is shown
  useEffect(() => {
    if (show) {
      setCompletionHandled(false)
      setIsGenerating(true) // Reset generating state as well
    }
  }, [show])

  // Get the tenant domain for room name
  const tenantDomain = getTenantDomain()
  // Extract the subdomain to use as room name (e.g., "lyceumtest" from "lyceumtest.ilmversity.dev")
  const roomName = tenantDomain.split('.')[0]

  // Function to log socket messages to console and API
  const logSocketMessageToAPI = (eventName: string, message: string, type: string) => {
    // Add file and line information for failure logs
    const logMessage = type === SocketEventType.FAILURE ? `${message} [${getFileInfo()}]` : message

    // Log to console
    //console.log(`Socket ${eventName}: ${logMessage} (Type: ${type})`)

    // Count all 'timetable-progress' events as socket messages
    // if (eventName === 'timetable-progress') {
    //   if (isMountedRef.current) {
    //     setSocketMessageCount((prev) => prev + 1)
    //   }
    // }
    // // Count all 'timetable-status-api' events as API calls
    // else if (eventName === 'timetable-status-api') {
    //   if (isMountedRef.current) {
    //     setApiCallCount((prev) => prev + 1)
    //   }
    // }

    // Log to API through Redux
    dispatch(
      logSocketMessage({
        tenant: tenantDomain,
        channel: roomName,
        event: eventName,
        data: logMessage,
        type:
          type === SocketEventType.TRACKING
            ? 'frontend_tracking'
            : type === SocketEventType.FAILURE
              ? 'frontend_failure'
              : 'frontend_transition',
        count: 1,
      })
    )

    // Also use the existing logger
    logSocketEvent(eventName, logMessage, type as SocketEventType)
  }

  // Function to calculate percentage based on current step and total steps
  const calculatePercentage = (currentStep: number, totalSteps: number): number => {
    if (totalSteps <= 0) return 0
    return Math.round((currentStep / totalSteps) * 100)
  }

  // Function to animate chart data updates
  const animateChartUpdate = (newData: typeof progressData) => {
    if (!rootRef.current || !chartInstance.current || !isMountedRef.current) return

    const chart = chartInstance.current

    // Get second series which shows the actual values
    const series = chart.series.getIndex(1) as am5radar.RadarColumnSeries
    if (!series) return

    // For each category, animate from current to target value
    newData.forEach((item, index) => {
      const dataItem = series.dataItems[index]
      if (!dataItem) return

      // Animate value change
      series.data.setIndex(index, item)
      dataItem.animate({
        key: 'valueX',
        to: item.value,
        duration: 800,
        easing: am5.ease.out(am5.ease.cubic),
      })
    })
  }

  // Function to fetch status data from API using Redux
  const fetchStatusData = () => {
    if (!isMountedRef.current) return

    const onSuccess = (response: GetStatusResponse) => {
      if (!isMountedRef.current) return

      if (response.statusCode === 200 && response.result.length > 0) {
        const statusData = response.result[0]

        // Log API response
        logSocketMessageToAPI(
          'timetable-status-api',
          `API Status: Processing: ${statusData.processing}%, Generating: ${statusData.generating}%, ` +
            `Validating: ${statusData.validating}%, Finalizing: ${statusData.finalizing}%`,
          SocketEventType.TRACKING
        )

        // Create new data with updated values
        const newProgressData = progressData.map((item) => {
          if (item.category === 'Processing') {
            return {
              ...item,
              value: statusData.processing,
              columnSettings: {
                fillOpacity: 1,
                fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Processing'])),
              },
            }
          } else if (item.category === 'Generating Timetable') {
            return {
              ...item,
              value: statusData.generating,
              columnSettings: {
                fillOpacity: 1,
                fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Generating Timetable'])),
              },
            }
          } else if (item.category === 'Validating Constraints') {
            return {
              ...item,
              value: statusData.validating,
              columnSettings: {
                fillOpacity: 1,
                fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Validating Constraints'])),
              },
            }
          } else if (item.category === 'Finalizing the Structure') {
            return {
              ...item,
              value: statusData.finalizing,
              columnSettings: {
                fillOpacity: 1,
                fill: am5.color(getCSSVariableValue(CATEGORY_COLORS['Finalizing the Structure'])),
              },
            }
          }
          return item
        })

        // Update state
        setProgressData(newProgressData)

        // Animate chart update
        animateChartUpdate(newProgressData)

        // Check if the process is still generating
        const allComplete = Object.values(statusData).every((value) => value === 100)
        setIsGenerating(!allComplete)

        // Only call onComplete when finalizing reaches 100%
        // This ensures the process is fully complete before notifying
        if (statusData.finalizing === 100 && onComplete && !completionHandled) {
          setCompletionHandled(true)
          onComplete(versionId || undefined)
        }
      }
    }

    const onFailure = (error: any) => {
      if (!isMountedRef.current) return
      console.error('Error fetching status data:', error)

      // Log API failure
      logSocketMessageToAPI(
        'timetable-status-api',
        `API Status fetch failed: ${error?.message || 'Unknown error'}`,
        SocketEventType.FAILURE
      )
    }

    dispatch(getTimetableStatus(onSuccess, onFailure))
  }

  // Socket event listener
  useEffect(() => {
    if (!socket || !isMountedRef.current) return

    // Join tenant-specific room for timetable progress
    if (show) {
      const progressRoomName = `${roomName}`
      joinRoom(progressRoomName)

      // Log room joining
      logSocketMessageToAPI(
        'timetable-socket-room',
        `Joined room: ${progressRoomName}`,
        SocketEventType.TRANSITION
      )
    }

    const onRawProgressUpdate = (data: any) => {
      if (!isMountedRef.current) return

      lastSocketActivityRef.current = Date.now()
      socketActive.current = true

      if (!data || typeof data !== 'object') {
        // Log malformed data
        logSocketMessageToAPI(
          'timetable-progress',
          `Received malformed data: ${JSON.stringify(data)}`,
          SocketEventType.FAILURE
        )
        return
      }

      // Extract message from data
      const message = data.message || ''

      // Extract version_id from data if present
      const dataVersionId = data.version_id || data.versionId || null

      if (typeof message !== 'string') {
        // Log invalid data format
        logSocketMessageToAPI(
          'timetable-progress',
          `Received invalid message format: ${JSON.stringify(data)}`,
          SocketEventType.FAILURE
        )
        return
      }

      // Store version_id when available
      if (dataVersionId && dataVersionId !== versionId) {
        setVersionId(dataVersionId)
        logSocketMessageToAPI(
          'timetable-progress',
          `Version ID received: ${dataVersionId}`,
          SocketEventType.TRACKING
        )
      }

      // Parse the new socket message format
      // Expected format: [category] [stepName] step [currentStep] of [totalSteps]
      const processingMatch = message.match(/processing\s+(.+)\s+step\s+(\d+)\s+of\s+(\d+)/i)
      const generatingMatch = message.match(/generating\s+(.+)\s+step\s+(\d+)\s+of\s+(\d+)/i)
      const validatingMatch = message.match(/validating\s+(.+)\s+step\s+(\d+)\s+of\s+(\d+)/i)
      const finalizingMatch = message.match(/finalizing\s+(.+)\s+step\s+(\d+)\s+of\s+(\d+)/i)

      let categoryKey: string | null = null
      let currentStep = 0
      let totalSteps = 0
      let stepName = ''
      let matchedCategory: CategoryType | null = null

      if (processingMatch) {
        categoryKey = 'processing'
        stepName = processingMatch[1]
        currentStep = parseInt(processingMatch[2], 10)
        totalSteps = parseInt(processingMatch[3], 10) || TOTAL_STEPS.processing
        matchedCategory = 'Processing'
      } else if (generatingMatch) {
        categoryKey = 'generating'
        stepName = generatingMatch[1]
        currentStep = parseInt(generatingMatch[2], 10)
        totalSteps = parseInt(generatingMatch[3], 10) || TOTAL_STEPS.generating
        matchedCategory = 'Generating Timetable'
      } else if (validatingMatch) {
        categoryKey = 'validating'
        stepName = validatingMatch[1]
        currentStep = parseInt(validatingMatch[2], 10)
        totalSteps = parseInt(validatingMatch[3], 10) || TOTAL_STEPS.validating
        matchedCategory = 'Validating Constraints'
      } else if (finalizingMatch) {
        categoryKey = 'finalizing'
        stepName = finalizingMatch[1]
        currentStep = parseInt(finalizingMatch[2], 10)
        totalSteps = parseInt(finalizingMatch[3], 10) || TOTAL_STEPS.finalizing
        matchedCategory = 'Finalizing the Structure'
      }

      if (!categoryKey || !matchedCategory) {
        // Try to match with more flexible regex as fallback
        const generalMatch = message.match(/(\w+)\s+(.+)\s+step\s+(\d+)\s+of\s+(\d+)/i)

        if (generalMatch) {
          const category = generalMatch[1].toLowerCase()
          if (category === 'processing') {
            categoryKey = 'processing'
            matchedCategory = 'Processing'
            totalSteps = TOTAL_STEPS.processing
          } else if (category === 'generating') {
            categoryKey = 'generating'
            matchedCategory = 'Generating Timetable'
            totalSteps = TOTAL_STEPS.generating
          } else if (category === 'validating') {
            categoryKey = 'validating'
            matchedCategory = 'Validating Constraints'
            totalSteps = TOTAL_STEPS.validating
          } else if (category === 'finalizing') {
            categoryKey = 'finalizing'
            matchedCategory = 'Finalizing the Structure'
            totalSteps = TOTAL_STEPS.finalizing
          }

          if (categoryKey) {
            stepName = generalMatch[2]
            currentStep = parseInt(generalMatch[3], 10)
            totalSteps = parseInt(generalMatch[4], 10) || totalSteps
          }
        }
      }

      // If still no match, log the message and return
      if (!categoryKey || !matchedCategory) {
        // Log unmatched message
        logSocketMessageToAPI(
          'timetable-progress',
          `Unmatched format: ${message}`,
          SocketEventType.TRACKING
        )
        return
      }

      // Calculate progress percentage
      const progress = calculatePercentage(currentStep, totalSteps)

      // Log socket message reception with calculated percentage
      logSocketMessageToAPI(
        'timetable-progress',
        `${matchedCategory}: ${stepName} (Step ${currentStep}/${totalSteps} - ${progress}%)`,
        SocketEventType.TRACKING
      )

      // Update steps tracker
      setStepsTracker((prev) => ({
        ...prev,
        [categoryKey as keyof typeof prev]: currentStep,
      }))

      // Create new data with updated category
      const newProgressData = progressData.map((item) =>
        item.category === matchedCategory
          ? {
              ...item,
              value: progress,
              columnSettings: {
                fillOpacity: 1,
                fill: am5.color(getCSSVariableValue(CATEGORY_COLORS[matchedCategory])),
              },
            }
          : item
      )

      // Update state
      setProgressData(newProgressData)

      // Animate chart update
      animateChartUpdate(newProgressData)

      // Check if finalizing is complete or all progress items are at 100%
      const finalizingComplete = categoryKey === 'finalizing' && currentStep === totalSteps
      const allComplete = newProgressData.every((item) => item.value === 100)

      if ((finalizingComplete || allComplete) && !completionHandled) {
        setIsGenerating(false)
        setCompletionHandled(true)
        if (onComplete) {
          onComplete(versionId || undefined)
        }
      }

      // If we have a valid category, update the active category state
      if (matchedCategory) {
        setActiveCategory(matchedCategory)
      }
    }

    socket.on('timetable-progress', onRawProgressUpdate)

    return () => {
      socket.off('timetable-progress', onRawProgressUpdate)
      if (show) {
        const progressRoomName = `${roomName}`
        leaveRoom(progressRoomName)

        // Log room leaving
        logSocketMessageToAPI(
          'timetable-socket-room',
          `Left room: ${progressRoomName}`,
          SocketEventType.TRANSITION
        )
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onComplete, progressData, show, joinRoom, leaveRoom, roomName, dispatch])

  // Set up socket activity check and API polling
  useEffect(() => {
    if (!show || !isMountedRef.current) return

    // Check socket activity every 10 seconds
    const socketActivityCheck = setInterval(() => {
      if (!isMountedRef.current) {
        clearInterval(socketActivityCheck)
        return
      }

      const now = Date.now()
      const timeSinceLastActivity = now - lastSocketActivityRef.current

      // If no socket activity for more than 60 seconds, switch to API polling
      if (timeSinceLastActivity > 60000 && socketActive.current) {
        socketActive.current = false

        // Log socket inactivity
        logSocketMessageToAPI(
          'timetable-socket-inactive',
          'Socket inactive for 60 seconds, switching to API polling',
          SocketEventType.FAILURE
        )

        // Start polling the API if not already polling
        if (!pollingIntervalRef.current) {
          fetchStatusData() // Fetch immediately when switching
          pollingIntervalRef.current = setInterval(() => {
            if (isMountedRef.current) {
              fetchStatusData()
            } else if (pollingIntervalRef.current) {
              clearInterval(pollingIntervalRef.current)
              pollingIntervalRef.current = null
            }
          }, 60000) // Then every minute
        }
      } else if (timeSinceLastActivity <= 60000 && !socketActive.current) {
        // If socket becomes active again and we're polling, stop polling
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
        socketActive.current = true

        // Log socket activity resumed
        logSocketMessageToAPI(
          'timetable-socket-active',
          'Socket active again, stopped API polling',
          SocketEventType.TRANSITION
        )
      }
    }, 10000)

    return () => {
      clearInterval(socketActivityCheck)
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, dispatch]) // Only re-run when show changes

  // Cleanup function
  const cleanupChart = () => {
    if (rootRef.current) {
      rootRef.current.dispose()
      rootRef.current = null
      chartInstance.current = null
    }
  }

  useEffect(() => {
    // Only initialize chart when modal is shown
    if (!show || !chartRef.current || !isMountedRef.current) return

    // Clean up previous instance if it exists
    cleanupChart()

    // Create root
    const root = am5.Root.new(chartRef.current)
    rootRef.current = root

    // Disable logo
    root._logo?.dispose()

    // Enable animations
    root.setThemes([am5themes_Animated.new(root)])

    // Configure color settings
    root.interfaceColors.set('grid', am5.color(0xffffff))

    // Create chart
    const chart = root.container.children.push(
      am5radar.RadarChart.new(root, {
        panX: false,
        panY: false,
        wheelX: 'panX',
        wheelY: 'zoomX',
        innerRadius: am5.percent(20),
        startAngle: -90,
        endAngle: 180,
      })
    )

    // Store chart instance in ref
    chartInstance.current = chart

    // Create axes
    const xRenderer = am5radar.AxisRendererCircular.new(root, {})
    xRenderer.labels.template.setAll({radius: 10})
    xRenderer.grid.template.setAll({forceHidden: true})

    const xAxis = chart.xAxes.push(
      am5xy.ValueAxis.new(root, {
        renderer: xRenderer,
        min: 0,
        max: 100,
        strictMinMax: true,
        numberFormat: "#'%'",
        tooltip: am5.Tooltip.new(root, {}),
      })
    )

    xAxis.get('renderer').labels.template.setAll({
      fill: am5.color(getCSSVariableValue('--bs-gray-500')),
      fontWeight: '500',
      fontSize: 16,
    })

    const yRenderer = am5radar.AxisRendererRadial.new(root, {minGridDistance: 20})

    yRenderer.labels.template.setAll({
      centerX: am5.p100,
      fontWeight: '500',
      fontSize: 18,
      fill: am5.color(getCSSVariableValue('--bs-gray-500')),
      templateField: 'columnSettings',
    })

    yRenderer.grid.template.setAll({forceHidden: true})

    const yAxis = chart.yAxes.push(
      am5xy.CategoryAxis.new(root, {
        categoryField: 'category',
        renderer: yRenderer,
      })
    )

    yAxis.data.setAll(progressData)

    // Create series
    const series1 = chart.series.push(
      am5radar.RadarColumnSeries.new(root, {
        xAxis: xAxis,
        yAxis: yAxis,
        clustered: false,
        valueXField: 'full',
        categoryYField: 'category',
        fill: root.interfaceColors.get('alternativeBackground'),
      })
    )

    series1.columns.template.setAll({
      width: am5.p100,
      fillOpacity: 0.08,
      strokeOpacity: 0,
      cornerRadius: 20,
    })

    series1.data.setAll(progressData)

    const series2 = chart.series.push(
      am5radar.RadarColumnSeries.new(root, {
        xAxis: xAxis,
        yAxis: yAxis,
        clustered: false,
        valueXField: 'value',
        categoryYField: 'category',
      })
    )

    series2.columns.template.setAll({
      width: am5.p100,
      strokeOpacity: 0,
      tooltipText: '{category}: {valueX}%',
      cornerRadius: 20,
      templateField: 'columnSettings',
    })

    // Add animation to columns
    series2.columns.template.set('fillOpacity', 0.1)
    series2.columns.template.set('strokeOpacity', 0)

    series2.columns.template.states.create('hover', {
      fillOpacity: 1.0,
      strokeOpacity: 0.5,
    })

    // Add initial data with zero values and then animate to actual values
    series2.data.setAll(progressData.map((item) => ({...item, value: 0})))

    // Animate each item from 0 to actual value
    let animationTimeout: NodeJS.Timeout | null = null

    if (isMountedRef.current) {
      animationTimeout = setTimeout(() => {
        if (!isMountedRef.current) return

        progressData.forEach((item, index) => {
          series2.data.setIndex(index, item)
          if (item.value > 0) {
            series2.dataItems[index].animate({
              key: 'valueX',
              to: item.value,
              duration: 1500,
              easing: am5.ease.out(am5.ease.elastic),
            })
          }
        })
      }, 500)
    }

    // Try to remove branding/logo
    setTimeout(() => {
      // Use plain DOM approach as a fallback
      // This waits for chart to be rendered and then modifies the DOM directly
      const logoElements = document.querySelectorAll('a[href*="amcharts"]')
      logoElements.forEach((element) => {
        ;(element as HTMLElement).style.display = 'none'
      })
    }, 1000)

    // Animate
    series1.appear(1000)
    series2.appear(1000)
    chart.appear(1000, 100)

    // Log chart creation
    logSocketMessageToAPI(
      'timetable-chart-init',
      'Progress chart initialized',
      SocketEventType.TRACKING
    )

    // Cleanup on unmount or when modal is hidden
    return () => {
      if (animationTimeout) {
        clearTimeout(animationTimeout)
      }
      cleanupChart()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, dispatch]) // Only re-run when show changes

  // Helper to get the current color for the spinner
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const getSpinnerColor = () => {
    const colorVar = CATEGORY_COLORS[activeCategory]
    return getCSSVariableValue(colorVar)
  }

  // Map category to Bootstrap variant
  const getCategoryVariant = (): string => {
    switch (activeCategory) {
      case 'Processing':
        return 'info'
      case 'Generating Timetable':
        return 'danger'
      case 'Validating Constraints':
        return 'primary'
      case 'Finalizing the Structure':
        return 'success'
      default:
        return 'primary'
    }
  }

  return (
    <Modal size='lg' centered show={show} onHide={onHide} backdrop='static' keyboard={false}>
      <Modal.Header closeButton>
        <Modal.Title>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROGRESS_TITLE'})}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className='position-relative'>
          <div ref={chartRef} style={{width: '100%', height: '400px'}} />

          {/* Centered Spinner with Dynamic Color */}
          {isGenerating && (
            <div
              className='position-absolute'
              style={{
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 10,
              }}
            >
              <Spinner
                animation='grow'
                role='status'
                variant={getCategoryVariant()}
                style={{
                  width: '3rem',
                  height: '3rem',
                  opacity: 0.8,
                }}
              />
            </div>
          )}
        </div>
        {/* Add message counters */}
        {/* <div className='d-flex justify-content-center align-items-center mt-4 gap-4'>
          <div className='d-flex flex-column align-items-center'>
            <Badge bg='primary' className='px-3 py-2 fs-6 fw-bold text-white'>
              I/O Count: {socketMessageCount}
            </Badge>
          </div>

          <div className='d-flex flex-column align-items-center'>
            <Badge bg='danger' className='px-3 py-2 fs-6 fw-bold text-white'>
              API Count: {apiCallCount}
            </Badge>
          </div>
        </div> */}
      </Modal.Body>
    </Modal>
  )
}

export default ProgressChart
