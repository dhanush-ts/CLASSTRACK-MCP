"use client"

import React, { useEffect, useState } from 'react'
import { Bar, Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  TimeScale
} from 'chart.js'
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from '@/api' 
import 'react-circular-progressbar/dist/styles.css'
import { AttendanceDash } from './AttendanceDash'
import { subDays, format } from 'date-fns'
import { faker } from '@faker-js/faker'

// Register Chart.js components
ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  TimeScale,
  ChartDataLabels
)

export const Dashboard = ({ id }) => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [data, setData] = useState({
    marks: [],
    interactions: [],
    feedback: {
      overall_rating: 0,
      feedback: []
    },
    attendance: {
      data: [],
      history: []
    }
  })
  const [timeFilter, setTimeFilter] = useState('week')
  const [showAttendanceTable, setShowAttendanceTable] = useState(false)

  const jwt = JSON.parse(localStorage.getItem("jwt") || '""')

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [marksRes, interactionsRes, feedbackRes, attendanceRes] = await Promise.all([
          fetch(`${api}student/mark/${id}/`, {
            headers: { 'Authorization': `Bearer ${jwt}` }
          }),
          fetch(`${api}features/interaction/${id}/`, {
            headers: { 'Authorization': `Bearer ${jwt}` }
          }),
          fetch(`${api}features/feedback/${id}/`, {
            headers: { 'Authorization': `Bearer ${jwt}` }
          }),
          fetch(`${api}student/sub-attendance/${id}/overall/`, {
            headers: { 'Authorization': `Bearer ${jwt}` }
          })
        ])

        const [marksData, interactionsData, feedbackData, attendanceData] = await Promise.all([
          marksRes.json(),
          interactionsRes.json(),
          feedbackRes.json(),
          attendanceRes.json()
        ])

        setData({
          marks: marksData,
          interactions: interactionsData,
          feedback: feedbackData,
          attendance: attendanceData
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [id, jwt])

  // Process marks data for charts
  const categories = ['CAT 1', 'CAT 2', 'CAT 3', 'SEM']
  const processedMarks = categories.reduce((acc, category) => {
    const categoryData = data.marks.filter(mark => mark.exam === category)
    const passCount = categoryData.filter(mark => mark.secured > 49).length
    const totalCount = categoryData.length
    const avgScore = categoryData.reduce((sum, mark) => sum + mark.secured, 0) / (totalCount || 1)

    acc.passPercentages[category] = totalCount ? (passCount / totalCount * 100).toFixed(2) : 0
    acc.averageScores[category] = avgScore.toFixed(2)
    return acc
  }, { passPercentages: {}, averageScores: {} })

  const generateDateRange = (days) => {
    return Array.from({ length: days }, (_, i) => {
      return format(subDays(new Date(), i), 'yyyy-MM-dd')
    }).reverse()
  }

  const generateAttendanceData = (days) => {
    const dateRange = generateDateRange(days)
    return dateRange.map(date => ({
      date,
      present: faker.number.int({ min: 30, max: 50 }),
      absent: faker.number.int({ min: 0, max: 10 }),
      OD: faker.number.int({ min: 0, max: 5 })
    }))
  }

  const processAttendanceData = (history, filter) => {
    const days = filter === 'week' ? 7 : 30
    const fakeData = generateAttendanceData(days)
    
    if (history.length === 0 || history.every(day => day.present === 0 && day.absent === 0 && day.OD === 0)) {
      return fakeData
    }

    return fakeData.map(fakeDay => {
      const realDay = history.find(day => day.date === fakeDay.date)
      return realDay ? {
        ...realDay,
        absent: Math.abs(realDay.absent),
        OD: Math.abs(realDay.OD)
      } : fakeDay
    })
  }

  const attendanceData = processAttendanceData(data.attendance.history, timeFilter)

  // Chart configurations
  const chartConfigs = {
    bar: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
        },
        datalabels: {
          color: 'white',
          anchor: 'end',
          align: 'start',
          offset: -20,
          font: {
            weight: 'bold'
          }
        }
      },
      scales: {
        x: {
          grid: {
            display: false,
          }
        },
        y: {
          beginAtZero: true,
          grid: {
            color: 'rgba(0, 0, 0, 0.1)',
          }
        }
      },
      animation: {
        duration: 1000,
        easing: 'easeInOutQuart'
      }
    },
    line: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top'
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          callbacks: {
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.y !== null) {
                label += context.parsed.y;
              }
              return label;
            }
          }
        }
      },
      scales: {
        x: {
          grid: {
            display: false
          },
          title: {
            display: true,
            text: 'Date'
          }
        },
        y: {
          grid: {
            color: 'rgba(0, 0, 0, 0.1)'
          },
          stacked: true,
          beginAtZero: true,
          title: {
            display: true,
            text: 'Number of Students'
          },
          ticks: {
            stepSize: 1
          }
        }
      },
      elements: {
        point: {
          radius: 4,
          hoverRadius: 6,
        },
        line: {
          tension: 0.2
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="overflow-hidden">
            <CardHeader className="space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[200px] w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-[600px] items-center justify-center">
        <p className="text-destructive">Error loading dashboard data: {error}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3 animate-in fade-in-50 duration-500">
      {/* Pass Percentage Chart */}
      <Card className="col-span-1">
        <CardHeader>
          <CardTitle>Pass Percentage by Category</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <Bar
            data={{
              labels: categories,
              datasets: [{
                label: 'Pass Percentage',
                data: Object.values(processedMarks.passPercentages),
                backgroundColor: 'rgba(75, 192, 192, 0.6)',
                borderColor: 'rgba(75, 192, 192, 1)',
                borderWidth: 1,
                borderRadius: 8
              }]
            }}
            options={chartConfigs.bar}
          />
        </CardContent>
      </Card>

      {/* Average Scores Chart */}
      <Card className="col-span-1">
        <CardHeader>
          <CardTitle>Average Scores by Category</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <Bar
            data={{
              labels: categories,
              datasets: [{
                label: 'Average Score',
                data: Object.values(processedMarks.averageScores),
                backgroundColor: 'rgba(153, 102, 255, 0.6)',
                borderColor: 'rgba(153, 102, 255, 1)',
                borderWidth: 1,
                borderRadius: 8
              }]
            }}
            options={chartConfigs.bar}
          />
        </CardContent>
      </Card>

      {/* Feedback Rating Card */}
      <Card className="col-span-1">
        <CardHeader>
          <CardTitle>Overall Feedback Rating</CardTitle>
        </CardHeader>
        <CardContent className="flex h-[300px] items-center justify-center p-6">
          <div className="h-48 w-48">
            <CircularProgressbar
              value={data.feedback.overall_rating}
              maxValue={5}
              text={`${data.feedback.overall_rating.toFixed(2)}/5`}
              styles={buildStyles({
                pathColor: data.feedback.overall_rating >= 4 ? '#22c55e' : '#4BC0C0',
                textColor: 'hsl(var(--foreground))',
                trailColor: 'hsl(var(--muted))',
                pathTransitionDuration: 0.5
              })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Attendance Line Chart */}
      <Card className="col-span-full">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Attendance Trends</CardTitle>
          <div className="flex items-center space-x-2">
            <Select value={timeFilter} onValueChange={setTimeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select time period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Last Week</SelectItem>
                <SelectItem value="month">Last Month</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setShowAttendanceTable(!showAttendanceTable)}>
              {showAttendanceTable ? 'Hide' : 'View'} Details
            </Button>
          </div>
        </CardHeader>
        <CardContent className="h-[400px]">
          <Line
            data={{
              labels: attendanceData.map(item => item.date),
              datasets: [
                {
                  label: 'Present',
                  data: attendanceData.map(item => item.present),
                  borderColor: 'rgb(75, 192, 192)',
                  backgroundColor: 'rgba(75, 192, 192, 0.5)',
                  fill: true,
                },
                {
                  label: 'Absent',
                  data: attendanceData.map(item => item.absent),
                  borderColor: 'rgb(255, 99, 132)',
                  backgroundColor: 'rgba(255, 99, 132, 0.5)',
                  fill: true,
                },
                {
                  label: 'On Duty',
                  data: attendanceData.map(item => item.OD),
                  borderColor: 'rgb(255, 205, 86)',
                  backgroundColor: 'rgba(255, 205, 86, 0.5)',
                  fill: true,
                }
              ]
            }}
            options={chartConfigs.line}
          />
        </CardContent>
      </Card>

      {/* Attendance Table */}
      {showAttendanceTable && (
        <Card className="col-span-full">
          <CardHeader>
            <CardTitle>Individual Attendance Status</CardTitle>
          </CardHeader>
          <CardContent>
            <AttendanceDash data={data.attendance.data} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}