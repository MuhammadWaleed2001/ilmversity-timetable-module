import {FC, useCallback, useEffect, useState} from 'react'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {getTimetableCategories} from 'setup/redux/Actions/Timetable/timetable'

interface MyComponentProps {
  setConstraintCategory: any
  setSelectedConstraint: any
  selectedLevelId: number | null
  selectedDurationId: number | null
}

const ConstraintCategory: FC<MyComponentProps> = ({
  setConstraintCategory,
  setSelectedConstraint,
  selectedLevelId,
  selectedDurationId,
}) => {
  const intl = useIntl()
  const dispatch = useDispatch()

  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [categories, setCategories] = useState<any[]>([])
  const [categoryColors, setCategoryColors] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [totalConstraints, setTotalConstraints] = useState<number>(0)

  const loadCategories = useCallback(() => {
    const onSuccess = (res: any) => {
      const fetchedCategories = res.result.data.map((category: any) => ({
        label: `${category.name}`,
        id: category.id,
        count: category.preference_count,
      }))

      setCategories(fetchedCategories)
      setTotalConstraints(res.result.total_constraints_count)
      setCategoryColors(getUniqueColors(fetchedCategories.length)) // Generate colors only once
    }

    const onFailure = () => {
      setLoading(true)
    }

    dispatch(
      getTimetableCategories(
        {
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        },
        onSuccess,
        onFailure
      )
    )
  }, [dispatch, selectedLevelId, selectedDurationId])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const handleCategoryClick = (category: string) => {
    setConstraintCategory(category)
    setSelectedCategory(category)
    setSelectedConstraint('')
  }

  if (loading) {
    return <p>Loading...</p>
  }

  // Function to get unique colors for categories
  function getUniqueColors(count: number) {
    const colors = [
      '#df5286', // pink
      '#7fa900', // green
      '#F57F17', // orange
      '#357CD2', // blue
      '#8E24AA', // purple
      '#00BDAE', // teal
      '#1AAA55', // green
      '#710193', // dark purple
      '#FEC200', // yellow
    ]

    // Shuffle the colors array
    for (let i = colors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[colors[i], colors[j]] = [colors[j], colors[i]]
    }

    return colors.slice(0, count)
  }

  return (
    <div>
      <div>
        <div className='card card-xl-stretch mb-xl-4 min-h-100px'>
          {/* begin::Header */}
          <div className='card-header border-0 pt-5'>
            <div className='d-flex align-items-center justify-content-between w-100'>
              <h3 className='card-title align-items-start flex-column'>
                <span className='card-label fw-bolder text-dark'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.MAIN_CATEGORY'})}
                </span>
              </h3>
              <div className='d-flex align-items-center'>
                <span
                  className='badge badge-light-success fs-8 fw-bold'
                  style={{
                    color: '#000000',
                    backgroundColor: 'white',
                    marginRight: '2.25rem',
                  }}
                >
                  +{totalConstraints}
                </span>
              </div>
            </div>
          </div>
          {/* end::Header */}
          {/* begin::Body */}
          {categories.map((category: any, index: number) => (
            <div key={category.id}>
              {' '}
              <div
                className={`card-body d-flex align-items-center flex-stack p-5 m-2 ${
                  selectedCategory === category ? 'bg-light-warning rounded m-2' : ''
                }`}
                onClick={() => handleCategoryClick(category)}
                style={{cursor: 'pointer'}}
              >
                {/* begin::Symbol */}
                <div className='symbol symbol-40px me-4'>
                  <div
                    className='symbol-label fs-2 fw-bold'
                    style={{
                      backgroundColor: categoryColors[index],
                      color: 'white',
                    }}
                  >
                    {category.label.charAt(0).toUpperCase()}
                    {category.label.charAt(1).toUpperCase()}
                  </div>
                </div>
                {/* end::Symbol */}
                {/* begin::Section */}
                <div className='d-flex align-items-center flex-row-fluid flex-wrap'>
                  {/* begin:Category */}
                  <div className='flex-grow-1 me-2'>{category.label}</div>
                  {/* end:Category */}
                  <span
                    className='badge badge-light-success fs-8 fw-bold mx-4'
                    style={{
                      color: categoryColors[index],
                      backgroundColor: 'white',
                    }}
                  >
                    +{category.count}
                  </span>
                  {/* begin::Svg Icon */}
                  <div className='btn btn-sm btn-icon btn-bg-light btn-active-color-primary w-30px h-30px'>
                    <span className='svg-icon svg-icon-2'>
                      <svg
                        xmlns='http://www.w3.org/2000/svg'
                        width='24'
                        height='24'
                        viewBox='0 0 24 24'
                        fill='none'
                      >
                        <rect
                          opacity='0.5'
                          x='18'
                          y='13'
                          width='13'
                          height='2'
                          rx='1'
                          transform='rotate(-180 18 13)'
                          fill='currentColor'
                        ></rect>
                        <path
                          d='M15.4343 12.5657L11.25 16.75C10.8358 17.1642 10.8358 17.8358 11.25 18.25C11.6642 18.6642 12.3358 18.6642 12.75 18.25L18.2929 12.7071C18.6834 12.3166 18.6834 11.6834 18.2929 11.2929L12.75 5.75C12.3358 5.33579 11.6642 5.33579 11.25 5.75C10.8358 6.16421 10.8358 6.83579 11.25 7.25L15.4343 11.4343C15.7467 11.7467 15.7467 12.2533 15.4343 12.5657Z'
                          fill='currentColor'
                        ></path>
                      </svg>
                    </span>
                  </div>
                  {/* end::Svg Icon */}
                </div>
                {/* end::Section */}
              </div>
            </div>
          ))}
          {/* end::Body */}
        </div>
      </div>
    </div>
  )
}

export default ConstraintCategory
