import Spinner from 'common/components/Spinner'
import React, {FC, useEffect, useRef, useState} from 'react'
import {Collapse, Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
import {
  generateTimetableReportPDF,
  getTimetableReport,
} from 'setup/redux/Actions/Timetable/timetable'

import {KTSVG} from '_metronic/helpers'

import {dayMapping} from './utils'

const TimetableReport: FC<{show: boolean; onHide: () => void; initialReportData: any}> = ({
  show,
  onHide,
  initialReportData,
}) => {
  const intl = useIntl()
  const dispatch = useDispatch()

  // Get selected IDs from Redux
  const selectedLevelId = useSelector<RootState>((state) => state.mainReducer.selectedLevelId) as
    | number
    | null
  const selectedDurationId = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null
  const selectedVersionId = useSelector<RootState>(
    (state) => state.mainReducer.selectedVersionId
  ) as number | null
  const [loading, setLoading] = useState(true)
  const [reportData, setReportData] = useState<any>(null)
  const [openCollapse, setOpenCollapse] = useState<any>({})
  const reportRef = useRef(null)
  const [pdfLoading, setPdfLoading] = useState(false)

  const CACHE_KEY = 'timetableReportCache'
  const CACHE_EXPIRY_MINUTES = 2

  // Helper to get cached report
  const getCachedReport = () => {
    try {
      const cached = localStorage.getItem(CACHE_KEY)
      if (!cached) {
        return null
      }
      const {data, timestamp} = JSON.parse(cached)
      if (!data || !timestamp) {
        return null
      }
      // Check expiry
      const now = Date.now()
      if (now - timestamp > CACHE_EXPIRY_MINUTES * 60 * 1000) {
        localStorage.removeItem(CACHE_KEY)
        return null
      }
      return data
    } catch (e) {
      console.log('[TimetableReport] Cache error', e)
      return null
    }
  }

  // Helper to set cache
  const setCachedReport = (data: any) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({data, timestamp: Date.now()}))
    } catch (e) {
      console.log('[TimetableReport] Cache set error', e)
    }
  }

  // Function to directly check if dark mode is active
  const isDarkMode = () => {
    // Check various potential theme indicators
    const html = document.documentElement
    const body = document.body

    // Check for dark mode classes or attributes
    return (
      html.getAttribute('data-theme-mode') === 'dark' ||
      html.classList.contains('dark-mode') ||
      body.classList.contains('dark-mode') ||
      // Check for dark background color which usually indicates dark mode
      (getComputedStyle(body).backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/) &&
        parseInt(RegExp.$1) + parseInt(RegExp.$2) + parseInt(RegExp.$3) < 382)
    )
  }

  // Get success color based on dark mode (for headings only)
  const getSuccessColor = () => (isDarkMode() ? '#1AAA55' : '#006400')

  // Get danger color based on dark mode (for headings only)
  const getDangerColor = () => (isDarkMode() ? '#F64E60' : '#8B0000')

  // Get pending color (using Bootstrap info as a base, adjust if needed)
  const getPendingColor = () => (isDarkMode() ? '#3699FF' : '#007bff') // Light blue for dark, standard blue for light

  // Get text color based on theme (for constraint text)
  const getTextColor = () => (isDarkMode() ? '#ffffff' : '#000000')

  useEffect(() => {
    if (show) {
      // 1. Check cache first
      const cached = getCachedReport()
      if (cached) {
        setReportData(cached)
        setLoading(false)
        return
      }

      // 2. If cache not found, then use initialReportData or fetch from API
      if (initialReportData) {
        // If initialReportData is provided, use it directly
        setLoading(true) // Briefly set loading true for consistency if needed, then process
        // The transformation logic from the previous step is assumed to be here
        // For now, let's assume initialReportData is already in the correct transformed format
        // or that the transformation logic within this component can handle its structure.
        // We need to ensure the transformation logic is robust for pre-fetched data.

        // The following transformation logic is copied and adapted from your previous changes.
        // It expects initialReportData to be the raw API response (like report.txt).
        if (
          !initialReportData ||
          !initialReportData.message ||
          !Array.isArray(initialReportData.message)
        ) {
          console.error('Invalid initial report data structure:', initialReportData)
          toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
          setReportData(null) // Clear any previous data
          setLoading(false)
          return
        }
        try {
          const transformedData = initialReportData.message
            .map((item: any) => {
              const mainCategoryDetails = item.category
              if (
                !mainCategoryDetails ||
                !mainCategoryDetails.name ||
                !Array.isArray(mainCategoryDetails.subcategories)
              ) {
                console.warn('Skipping malformed category item:', item)
                return null
              }

              let categoryProgress = 0
              let categoryTotal = 0

              const uiConstraints = mainCategoryDetails.subcategories
                .map((sub: any) => {
                  if (typeof sub.pass !== 'number' || typeof sub.total !== 'number') {
                    console.warn(
                      'Skipping malformed subcategory:',
                      sub,
                      'in category:',
                      mainCategoryDetails.name
                    )
                    return null
                  }
                  categoryProgress += sub.pass || 0
                  categoryTotal += sub.total || 0

                  const aggregatedFailedItems = []
                  const subcategoryName = sub.name

                  if (Array.isArray(sub.constraint)) {
                    sub.constraint.forEach((constraintDetail: any) => {
                      // For Course Allocation, check if failed is not null and not empty
                      if (subcategoryName === 'Course Allocation') {
                        if (
                          constraintDetail.failed !== null &&
                          constraintDetail.failed !== undefined
                        ) {
                          // If failed is an array and has items, process each failure
                          if (
                            Array.isArray(constraintDetail.failed) &&
                            constraintDetail.failed.length > 0
                          ) {
                            constraintDetail.failed.forEach((failure: any) => {
                              const enrichedFailure = {...failure}
                              enrichedFailure._constraintRule = constraintDetail.name
                              enrichedFailure._failureSource = 'Course Allocation Rule'
                              // Add expected vs created slots info if available
                              if (constraintDetail.expectedSlots !== undefined) {
                                enrichedFailure._expectedSlots = constraintDetail.expectedSlots
                              }
                              if (constraintDetail.createdSlots !== undefined) {
                                enrichedFailure._createdSlots = constraintDetail.createdSlots
                              }
                              aggregatedFailedItems.push(enrichedFailure)
                            })
                          } else if (!Array.isArray(constraintDetail.failed)) {
                            // If failed is not an array but not null, treat as a single failure
                            const enrichedFailure = {
                              ...constraintDetail.failed,
                              _constraintRule: constraintDetail.name,
                              _failureSource: 'Course Allocation Rule',
                            }
                            // Add expected vs created slots info if available
                            if (constraintDetail.expectedSlots !== undefined) {
                              enrichedFailure._expectedSlots = constraintDetail.expectedSlots
                            }
                            if (constraintDetail.createdSlots !== undefined) {
                              enrichedFailure._createdSlots = constraintDetail.createdSlots
                            }
                            aggregatedFailedItems.push(enrichedFailure)
                          }
                        }
                      } else {
                        // For other subcategories, use the original logic
                        if (
                          Array.isArray(constraintDetail.failed) &&
                          constraintDetail.failed.length > 0
                        ) {
                          constraintDetail.failed.forEach((failure: any) => {
                            const enrichedFailure = {...failure}
                            enrichedFailure._failureSource = `Constraint Rule for ${subcategoryName}`
                            Object.keys(constraintDetail).forEach((key) => {
                              if (
                                key !== 'failed' &&
                                typeof constraintDetail[key] !== 'object' &&
                                constraintDetail[key] !== null
                              ) {
                                enrichedFailure[`_rule_${key}`] = constraintDetail[key]
                              }
                            })
                            aggregatedFailedItems.push(enrichedFailure)
                          })
                        }
                      }
                    })
                  }

                  if (
                    subcategoryName === 'Course Allocation' &&
                    Array.isArray(sub.subjectFailed) &&
                    sub.subjectFailed.length > 0
                  ) {
                    sub.subjectFailed.forEach((failure: any) => {
                      aggregatedFailedItems.push({
                        ...failure,
                        _failureSource: 'Subject Allocation Failure',
                      })
                    })
                  }
                  if (aggregatedFailedItems.length === 0 && (sub.pass || 0) !== (sub.total || 0)) {
                    aggregatedFailedItems.push({
                      _message: `Subcategory '${subcategoryName}' failed overall.`,
                      _passedChecks: sub.pass || 0,
                      _totalChecks: sub.total || 0,
                      _failureSource: 'Subcategory Overall Status',
                    })
                  }

                  return {
                    name: sub.name,
                    passed:
                      subcategoryName === 'Course Allocation'
                        ? aggregatedFailedItems.length === 0 && (sub.pass || 0) === (sub.total || 0)
                        : (sub.pass || 0) === (sub.total || 0),
                    value: sub.constraint,
                    failed: aggregatedFailedItems,
                    isGeneral: false,
                    passCount: sub.pass,
                    totalCount: sub.total,
                  }
                })
                .filter(Boolean)

              return {
                category: mainCategoryDetails.name,
                progress_constraints: categoryProgress,
                total_constraints: categoryTotal,
                constraints: uiConstraints,
              }
            })
            .filter(Boolean)

          setReportData(transformedData)
          setCachedReport(transformedData) // Cache after transform
        } catch (error: any) {
          console.error('Error transforming initial timetable report data:', error, error.stack)
          toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
          setReportData(null) // Clear data on error
        } finally {
          setLoading(false)
        }
      } else {
        // Fallback to fetching data if initialReportData is not provided
        setLoading(true)
        const onSuccess = (res: any) => {
          // This is the original transformation logic from your previous version
          // which expected res.result.data or res.result.
          // It should be reviewed if this fallback is still needed and if the
          // response structure for this path is different from initialReportData.
          // For now, I am keeping your established transformation for this path.
          if (!res || !res.message || !Array.isArray(res.message)) {
            // Assuming this path now also uses res.message
            console.error('Invalid response format (fallback fetch):', res)
            toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
            setReportData(null)
            setLoading(false)
            return
          }
          try {
            // Re-using the same transformation logic for consistency
            const transformedData = res.message
              .map((item: any) => {
                const mainCategoryDetails = item.category
                if (
                  !mainCategoryDetails ||
                  !mainCategoryDetails.name ||
                  !Array.isArray(mainCategoryDetails.subcategories)
                ) {
                  console.warn('(Fallback) Skipping malformed category item:', item)
                  return null
                }

                let categoryProgress = 0
                let categoryTotal = 0

                const uiConstraints = mainCategoryDetails.subcategories
                  .map((sub: any) => {
                    if (typeof sub.pass !== 'number' || typeof sub.total !== 'number') {
                      console.warn(
                        '(Fallback) Skipping malformed subcategory:',
                        sub,
                        'in category:',
                        mainCategoryDetails.name
                      )
                      return null
                    }
                    categoryProgress += sub.pass || 0
                    categoryTotal += sub.total || 0

                    const aggregatedFailedItems = []
                    const subcategoryName = sub.name

                    if (Array.isArray(sub.constraint)) {
                      sub.constraint.forEach((constraintDetail: any) => {
                        // For Course Allocation, check if failed is not null and not empty
                        if (subcategoryName === 'Course Allocation') {
                          if (
                            constraintDetail.failed !== null &&
                            constraintDetail.failed !== undefined
                          ) {
                            // If failed is an array and has items, process each failure
                            if (
                              Array.isArray(constraintDetail.failed) &&
                              constraintDetail.failed.length > 0
                            ) {
                              constraintDetail.failed.forEach((failure: any) => {
                                const enrichedFailure = {...failure}
                                enrichedFailure._constraintRule = constraintDetail.name
                                enrichedFailure._failureSource = 'Course Allocation Rule'
                                // Add expected vs created slots info if available
                                if (constraintDetail.expectedSlots !== undefined) {
                                  enrichedFailure._expectedSlots = constraintDetail.expectedSlots
                                }
                                if (constraintDetail.createdSlots !== undefined) {
                                  enrichedFailure._createdSlots = constraintDetail.createdSlots
                                }
                                aggregatedFailedItems.push(enrichedFailure)
                              })
                            } else if (!Array.isArray(constraintDetail.failed)) {
                              // If failed is not an array but not null, treat as a single failure
                              const enrichedFailure = {
                                ...constraintDetail.failed,
                                _constraintRule: constraintDetail.name,
                                _failureSource: 'Course Allocation Rule',
                              }
                              // Add expected vs created slots info if available
                              if (constraintDetail.expectedSlots !== undefined) {
                                enrichedFailure._expectedSlots = constraintDetail.expectedSlots
                              }
                              if (constraintDetail.createdSlots !== undefined) {
                                enrichedFailure._createdSlots = constraintDetail.createdSlots
                              }
                              aggregatedFailedItems.push(enrichedFailure)
                            }
                          }
                        } else {
                          // For other subcategories, use the original logic
                          if (
                            Array.isArray(constraintDetail.failed) &&
                            constraintDetail.failed.length > 0
                          ) {
                            constraintDetail.failed.forEach((failure: any) => {
                              const enrichedFailure = {...failure}
                              enrichedFailure._failureSource = `Constraint Rule for ${subcategoryName}`
                              Object.keys(constraintDetail).forEach((key) => {
                                if (
                                  key !== 'failed' &&
                                  typeof constraintDetail[key] !== 'object' &&
                                  constraintDetail[key] !== null
                                ) {
                                  enrichedFailure[`_rule_${key}`] = constraintDetail[key]
                                }
                              })
                              aggregatedFailedItems.push(enrichedFailure)
                            })
                          }
                        }
                      })
                    }

                    if (
                      subcategoryName === 'Course Allocation' &&
                      Array.isArray(sub.subjectFailed) &&
                      sub.subjectFailed.length > 0
                    ) {
                      sub.subjectFailed.forEach((failure: any) => {
                        aggregatedFailedItems.push({
                          ...failure,
                          _failureSource: 'Subject Allocation Failure',
                        })
                      })
                    }

                    if (
                      aggregatedFailedItems.length === 0 &&
                      (sub.pass || 0) !== (sub.total || 0)
                    ) {
                      aggregatedFailedItems.push({
                        _message: `Subcategory '${subcategoryName}' failed overall.`,
                        _passedChecks: sub.pass || 0,
                        _totalChecks: sub.total || 0,
                        _failureSource: 'Subcategory Overall Status',
                      })
                    }
                    return {
                      name: sub.name,
                      passed:
                        subcategoryName === 'Course Allocation'
                          ? aggregatedFailedItems.length === 0 &&
                            (sub.pass || 0) === (sub.total || 0)
                          : (sub.pass || 0) === (sub.total || 0),
                      value: sub.constraint,
                      failed: aggregatedFailedItems,
                      isGeneral: false,
                      passCount: sub.pass,
                      totalCount: sub.total,
                    }
                  })
                  .filter(Boolean)

                return {
                  category: mainCategoryDetails.name,
                  progress_constraints: categoryProgress,
                  total_constraints: categoryTotal,
                  constraints: uiConstraints,
                }
              })
              .filter(Boolean)

            setReportData(transformedData)
            setCachedReport(transformedData) // Cache after transform
          } catch (error: any) {
            console.error('Error transforming data (fallback fetch):', error, error.stack)
            toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
            setReportData(null)
          } finally {
            setLoading(false)
          }
        }

        const onFailure = (err: any) => {
          console.error('API Error (fallback fetch):', err)
          toast.error(
            err?.response?.data?.message || intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'})
          )
          setReportData(null)
          setLoading(false)
        }

        dispatch(getTimetableReport(onSuccess, onFailure))
      }
    } else {
      // If modal is hidden, clear data and reset loading state
      // but only if not already loading (to prevent issues if hiding during a fetch)
      if (!loading) {
        setReportData(null)
        // setLoading(false) // setLoading to false here could be redundant if already false
      }
    }
  }, [show, initialReportData, dispatch, intl, loading]) // Added loading to dependency array

  const toggleCollapse = (categoryName: string) => {
    setOpenCollapse((prev: any) => ({
      ...prev,
      [categoryName]: !prev[categoryName],
    }))
  }

  const getConstraintsList = (constraints: any[]) => {
    if (!constraints || constraints.length === 0) {
      return (
        <div className='p-4'>
          <div className='text-muted'>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.NO_CONSTRAINTS_DEFINED'})}
          </div>
        </div>
      )
    } // Find constraints with actual failures (non-empty failed arrays)
    const filteredConstraints = constraints.filter((c) => {
      // First check constraint's own failed array (this includes subjectFailed)
      if (c.failed && Array.isArray(c.failed) && c.failed.length > 0) {
        return true
      }

      // For Course Allocation, also check if any constraint rule has non-null failed
      if (c.name === 'Course Allocation' && c.value && Array.isArray(c.value)) {
        return c.value.some((rule: any) => {
          // Check for non-null failed (could be array or object)
          if (rule.failed !== null && rule.failed !== undefined) {
            // If it's an array, check if it has items
            if (Array.isArray(rule.failed)) {
              return rule.failed.length > 0
            }
            // If it's not an array but not null, it's a failure
            return true
          }
          return false
        })
      }

      // For other constraints, check if any value (constraint rule) has non-empty failed array
      if (c.value && Array.isArray(c.value)) {
        return c.value.some(
          (rule: any) => rule.failed && Array.isArray(rule.failed) && rule.failed.length > 0
        )
      }

      return false
    })

    const dangerColor = getDangerColor()
    const textColor = getTextColor()

    return (
      <div className='p-4'>
        {filteredConstraints.length > 0 ? (
          <div>
            <h6 className='mb-2' style={{color: dangerColor}}>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.FAILED_CONSTRAINTS'})}
            </h6>
            <ul className='list-unstyled ms-3'>
              {filteredConstraints.map((constraint, index) => {
                // Group failures by constraint rule to avoid duplication
                const failedRules: any[] = [] // Process rules in constraint.value that have failures
                if (constraint.value && Array.isArray(constraint.value)) {
                  constraint.value.forEach((rule: any) => {
                    // For Course Allocation, check for non-null failed
                    if (constraint.name === 'Course Allocation') {
                      if (rule.failed !== null && rule.failed !== undefined) {
                        // If it's an array with items, or a non-array object, it's a failure
                        if (
                          (Array.isArray(rule.failed) && rule.failed.length > 0) ||
                          !Array.isArray(rule.failed)
                        ) {
                          failedRules.push({
                            day: rule.day,
                            startTime: rule.startTime,
                            endTime: rule.endTime,
                            teacherName: rule.teacherName || rule.teacherId,
                            className: rule.className || rule.classId,
                            subjectName: rule.subjectName || rule.subjectId,
                            expectedSlots: rule.expectedSlots,
                            createdSlots: rule.createdSlots,
                            failedData: rule.failed,
                            hasFailed: true,
                          })
                        }
                      }
                    } else {
                      // For other constraints, use original logic
                      if (rule.failed && Array.isArray(rule.failed) && rule.failed.length > 0) {
                        failedRules.push({
                          day: rule.day,
                          startTime: rule.startTime,
                          endTime: rule.endTime,
                          teacherName: rule.teacherName || rule.teacherId,
                          className: rule.className || rule.classId,
                          subjectName: rule.subjectName || rule.subjectId,
                          hasFailed: true,
                        })
                      }
                    }
                  })
                } // Process direct failures on the constraint
                const directFailures =
                  constraint.failed &&
                  Array.isArray(constraint.failed) &&
                  constraint.failed.length > 0
                    ? constraint.failed
                    : []

                return (
                  <li key={`failed-${index}`} style={{color: textColor}} className='mb-2'>
                    <div>
                      <i className='fas fa-times-circle me-2' style={{color: dangerColor}}></i>
                      {constraint.name} ({constraint.passCount}/{constraint.totalCount})
                    </div>
                    {/* Show unique failed rules */}
                    {failedRules.length > 0 && (
                      <div className='ms-4 mt-2 mb-3'>
                        {failedRules.map((rule, ruleIdx) => (
                          <div key={ruleIdx} className='p-2 mb-1 bg-light-danger rounded'>
                            {' '}
                            {rule.day !== undefined && (
                              <div>
                                <strong>
                                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.DAY'})}:
                                </strong>{' '}
                                {dayMapping[rule.day as keyof typeof dayMapping] || rule.day}
                              </div>
                            )}
                            {rule.startTime !== undefined && (
                              <div>
                                <strong>
                                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.START_TIME'})}
                                  :
                                </strong>{' '}
                                {rule.startTime}
                              </div>
                            )}
                            {rule.endTime !== undefined && (
                              <div>
                                <strong>
                                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.END_TIME'})}:
                                </strong>{' '}
                                {rule.endTime}
                              </div>
                            )}{' '}
                            {rule.teacherName !== undefined && rule.teacherName && (
                              <div>
                                <strong>
                                  {intl.formatMessage({
                                    id: 'SCHEDULE.TIMETABLE.REPORT.TEACHER_NAME',
                                  })}
                                  :
                                </strong>{' '}
                                {rule.teacherName}
                              </div>
                            )}
                            {rule.className !== undefined && rule.className && (
                              <div>
                                <strong>
                                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.CLASS_NAME'})}
                                  :
                                </strong>{' '}
                                {rule.className}
                              </div>
                            )}{' '}
                            {rule.subjectName !== undefined && rule.subjectName && (
                              <div>
                                <strong>
                                  {intl.formatMessage({
                                    id: 'SCHEDULE.TIMETABLE.REPORT.SUBJECT_NAME',
                                  })}
                                  :
                                </strong>{' '}
                                {rule.subjectName}
                              </div>
                            )}
                            {rule.expectedSlots !== undefined && (
                              <div>
                                <strong>Expected Slots:</strong> {rule.expectedSlots}
                              </div>
                            )}{' '}
                            {rule.createdSlots !== undefined && (
                              <div>
                                <strong>Created Slots:</strong> {rule.createdSlots}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}{' '}
                    {/* Show Subject Allocation Failures for Course Allocation */}
                    {constraint.name === 'Course Allocation' &&
                      directFailures.filter(
                        (f: any) => f._failureSource === 'Subject Allocation Failure'
                      ).length > 0 && (
                        <div className='ms-4 mt-2 mb-3'>
                          <div className='fw-bold mb-2 text-danger'>
                            Subject Allocation Failures:
                          </div>
                          {directFailures
                            .filter(
                              (failure: any) =>
                                failure._failureSource === 'Subject Allocation Failure'
                            )
                            .map((failure: any, dfIdx: number) => (
                              <div key={dfIdx} className='p-2 mb-1 bg-light-danger rounded'>
                                {failure._message && (
                                  <div className='fw-bold'>{failure._message}</div>
                                )}
                                {/* Show all relevant fields for failed item */}
                                <div className='d-flex flex-column'>
                                  {failure.name && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.NAME'})}
                                        :
                                      </strong>{' '}
                                      {failure.name}
                                    </div>
                                  )}
                                  {(failure.className || failure.class_name) && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({
                                          id: 'SCHEDULE.TIMETABLE.REPORT.CLASS_NAME',
                                        })}
                                        :
                                      </strong>{' '}
                                      {failure.className || failure.class_name}
                                    </div>
                                  )}
                                  {(failure.subjectName || failure.subject_name) && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({
                                          id: 'SCHEDULE.TIMETABLE.REPORT.SUBJECT_NAME',
                                        })}
                                        :
                                      </strong>{' '}
                                      {failure.subjectName || failure.subject_name}
                                    </div>
                                  )}
                                  {(failure.teacherName || failure.teacher_name) && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({
                                          id: 'SCHEDULE.TIMETABLE.REPORT.TEACHER_NAME',
                                        })}
                                        :
                                      </strong>{' '}
                                      {failure.teacherName || failure.teacher_name}
                                    </div>
                                  )}
                                  {failure.day !== undefined && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.DAY'})}:
                                      </strong>{' '}
                                      {dayMapping[failure.day as keyof typeof dayMapping] ||
                                        failure.day}
                                    </div>
                                  )}
                                  {failure.startTime && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({
                                          id: 'SCHEDULE.TIMETABLE.REPORT.START_TIME',
                                        })}
                                        :
                                      </strong>{' '}
                                      {failure.startTime}
                                    </div>
                                  )}
                                  {failure.endTime && (
                                    <div>
                                      <strong>
                                        {intl.formatMessage({
                                          id: 'SCHEDULE.TIMETABLE.REPORT.END_TIME',
                                        })}
                                        :
                                      </strong>{' '}
                                      {failure.endTime}
                                    </div>
                                  )}
                                  {failure._expectedSlots !== undefined && (
                                    <div>
                                      <strong>Expected Slots:</strong> {failure._expectedSlots}
                                    </div>
                                  )}
                                  {failure._createdSlots !== undefined && (
                                    <div>
                                      <strong>Created Slots:</strong> {failure._createdSlots}
                                    </div>
                                  )}
                                  {failure.expectedSlots !== undefined && (
                                    <div>
                                      <strong>Expected Slots:</strong> {failure.expectedSlots}
                                    </div>
                                  )}
                                  {failure.createdSlots !== undefined && (
                                    <div>
                                      <strong>Created Slots:</strong> {failure.createdSlots}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div className='text-success'>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.NO_FAILED_CONSTRAINTS'})}
          </div>
        )}
      </div>
    )
  }

  // Download PDF handler
  const handleDownloadPDF = () => {
    setPdfLoading(true)
    dispatch(
      generateTimetableReportPDF(
        {
          validateOnly: true,
          ...(selectedLevelId && {level_id: selectedLevelId}),
          ...(selectedDurationId && {duration_id: selectedDurationId}),
          ...(selectedVersionId && {version_id: selectedVersionId}),
        },
        (response: any) => {
          const url = response?.result?.url
          if (url) {
            window.open(url, '_blank')
          } else {
            toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
          }
          setPdfLoading(false)
        },
        (error: any) => {
          toast.error(
            error?.response?.data?.message ||
              intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'})
          )
          setPdfLoading(false)
        }
      )
    )
  }

  return (
    <Modal show={show} onHide={onHide} size='lg' centered>
      <Modal.Header className='border-0 pb-0'>
        <div className='d-flex justify-content-end align-items-center w-100'>
          <Modal.Title style={{fontSize: '20px', fontWeight: '600'}} className='flex-grow-1'>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT_TITLE'})}
          </Modal.Title>
          <button
            className='btn btn-sm btn-icon btn-light-danger m-1'
            style={{marginRight: '8px'}}
            type='button'
            title={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.DOWNLOAD_PDF'})}
            onClick={handleDownloadPDF}
            disabled={pdfLoading}
          >
            {pdfLoading ? (
              <span
                className='spinner-border spinner-border-sm'
                role='status'
                aria-hidden='true'
              ></span>
            ) : (
              <i className='fa fa-file-pdf' style={{fontSize: '18px'}}></i>
            )}
          </button>
          <button type='button' className='btn-close' aria-label='Close' onClick={onHide} />
        </div>
      </Modal.Header>
      <Modal.Body>
        {loading ? (
          <div className='d-flex justify-content-center align-items-center p-5'>
            <Spinner color='primary' />
          </div>
        ) : reportData && Array.isArray(reportData) ? (
          <div className='card' ref={reportRef}>
            <div className='card-body'>
              <div className='table-responsive'>
                <table className='table table-row-bordered table-row-gray-100 align-middle gs-0 gy-3'>
                  <thead>
                    <tr className='fw-bold text-muted'>
                      <th style={{width: '40%'}}>
                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.CATEGORY'})}
                      </th>
                      <th style={{width: '20%'}}>
                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.PROGRESS'})}
                      </th>
                      <th style={{width: '40%'}}>
                        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.STATUS'})}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.map((item, index) => {
                      const isPending =
                        item.progress_constraints === 0 && item.total_constraints === 0
                      const isPassed =
                        item.progress_constraints === item.total_constraints && !isPending

                      let statusBadgeClass = isPassed ? 'success' : 'danger'
                      let statusText = isPassed
                        ? intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.PASSED'})
                        : intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.FAILED'})
                      let statusColor = isPassed ? getSuccessColor() : getDangerColor()

                      if (isPending) {
                        statusBadgeClass = 'info' // Bootstrap class for blue-ish color, or use a custom one
                        statusText = intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.PENDING'})
                        statusColor = getPendingColor()
                      }

                      return (
                        <React.Fragment key={index}>
                          <tr>
                            <td className='text-nowrap'>{item.category}</td>
                            <td className='text-nowrap'>
                              {item.progress_constraints} / {item.total_constraints}
                            </td>
                            <td className='text-nowrap pe-0'>
                              <div className='d-flex align-items-center justify-content-between w-100'>
                                <span
                                  className={`badge badge-${statusBadgeClass} d-flex align-items-center`}
                                  style={{
                                    backgroundColor: statusColor,
                                  }}
                                >
                                  {statusText}
                                </span>
                                <button
                                  className='btn btn-sm btn-icon btn-bg-light btn-active-color-primary'
                                  style={{width: '28px', height: '28px'}}
                                  onClick={() => toggleCollapse(item.category)}
                                >
                                  <KTSVG
                                    path={
                                      openCollapse[item.category]
                                        ? '/media/icons/duotune/arrows/arr081.svg'
                                        : '/media/icons/duotune/arrows/arr082.svg'
                                    }
                                    className='svg-icon-2'
                                  />
                                </button>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={3} className='p-0'>
                              <Collapse in={openCollapse[item.category]}>
                                {getConstraintsList(item.constraints)}
                              </Collapse>
                            </td>
                          </tr>
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className='alert alert-info'>
            {intl.formatMessage({id: 'GENERAL.NO_DATA_FOUND'})}
          </div>
        )}
      </Modal.Body>
    </Modal>
  )
}

export default TimetableReport
