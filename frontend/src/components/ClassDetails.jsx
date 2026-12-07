'use client'

import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js"
import { Bar, Pie } from "react-chartjs-2"
import { api } from '@/api'
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  ChartDataLabels,
  Tooltip,
  Legend,
  ArcElement
)

export const ClassDetails = () => {
  const [classData, setClassData] = useState(null)
  const [isDarkMode, setIsDarkMode] = useState(true)
  const { id } = useParams()

  useEffect(() => {
    const fetchClassData = async () => {
      const jwt = JSON.parse(localStorage.getItem('jwt'))
      if (!jwt) {
        console.error('No JWT found in localStorage')
        return
      }

      try {
        const response = await fetch(`${api}dashboard/class-stats/${id}`, {
          headers: {
            'Authorization': `Bearer ${jwt}`,
          },
        })

        if (!response.ok) {
          throw new Error('Failed to fetch class data')
        }

        const data = await response.json()
        setClassData(data)
      } catch (error) {
        console.error('Error fetching class data:', error)
      }
    }

    fetchClassData()

    setIsDarkMode(localStorage.getItem('dark')=='true')

    const handleStorageChange = (e) => {
      if (e.key === 'dark') {
        setIsDarkMode(e.newValue === 'true')
      }
    }

    window.addEventListener('storage', handleStorageChange)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [id])

  if (!classData) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>
  }

  const { subjects = [], students = [] } = classData

  const classifyStudent = (avgMark) => {
    if (avgMark >= 60) return "Excellent"
    if (avgMark >= 50 && avgMark < 60) return "Good"
    if (avgMark >= 40 && avgMark < 50) return "Average"
    return "Poor"
  }

  const studentsWithClassification = students
    .map((student) => ({
      ...student,
      classification: classifyStudent(student.average_mark),
    }))
    .sort((a, b) => b.average_mark - a.average_mark)

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: isDarkMode ? '#e0e0e0' : '#333333',
          font: {
            size: 12,
            weight: 'bold',
          },
        },
      },
      tooltip: {
        backgroundColor: isDarkMode ? 'rgba(0, 0, 0, 0.8)' : 'rgba(255, 255, 255, 0.8)',
        titleColor: isDarkMode ? '#ffffff' : '#333333',
        bodyColor: isDarkMode ? '#e0e0e0' : '#666666',
        borderColor: isDarkMode ? '#555555' : '#cccccc',
        borderWidth: 1,
        cornerRadius: 8,
        displayColors: false,
        padding: 12,
        titleFont: {
          size: 14,
          weight: 'bold',
        },
        bodyFont: {
          size: 12,
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: isDarkMode ? '#e0e0e0' : '#333333',
        },
      },
      y: {
        grid: {
          color: isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
          drawBorder: false,
        },
        ticks: {
          color: isDarkMode ? '#e0e0e0' : '#333333',
          // color: '#ffffff',
        },
      },
    },
    elements: {
      bar: {
        borderRadius: 8,
      },
    },
  }

  const subjectMarksData = {
    labels: subjects.map((s) => s.subject_title),
    datasets: [
      {
        label: "CAT 1 Marks",
        data: subjects.map((s) => s.avg_cat1_mark.toFixed(2)),
        backgroundColor: isDarkMode ? 'rgba(129, 140, 248, 0.8)' : 'rgba(99, 102, 241, 0.8)',
      },
      {
        label: "CAT 2 Marks",
        data: subjects.map((s) => s.avg_cat2_mark.toFixed(2)),
        backgroundColor: isDarkMode ? 'rgba(251, 146, 60, 0.8)' : 'rgba(249, 115, 22, 0.8)',
      },
      {
        label: "CAT 3 Marks",
        data: subjects.map((s) => s.avg_cat3_mark.toFixed(2)),
        backgroundColor: isDarkMode ? 'rgba(52, 211, 153, 0.8)' : 'rgba(16, 185, 129, 0.8)',
      },
    ],
  }

  const top5StudentsData = {
    labels: studentsWithClassification.slice(0, 5).map((s) => s.name),
    datasets: [
      {
        label: "Average Marks",
        data: studentsWithClassification.slice(0, 5).map((s) => s.average_mark.toFixed(2)),
        backgroundColor: isDarkMode ? 'rgba(251, 146, 60, 0.8)' : 'rgba(249, 115, 22, 0.8)',
      },
    ],
  }

  const pieChartData = {
    labels: ["Excellent", "Good", "Average", "Poor"],
    datasets: [
      {
        data: [
          studentsWithClassification.filter((s) => s.classification === "Excellent").length,
          studentsWithClassification.filter((s) => s.classification === "Good").length,
          studentsWithClassification.filter((s) => s.classification === "Average").length,
          studentsWithClassification.filter((s) => s.classification === "Poor").length,
        ],
        backgroundColor: [
          isDarkMode ? 'rgba(52, 211, 153, 0.8)' : 'rgba(16, 185, 129, 0.8)',
          isDarkMode ? 'rgba(59, 130, 246, 0.8)' : 'rgba(37, 99, 235, 0.8)',
          isDarkMode ? 'rgba(251, 146, 60, 0.8)' : 'rgba(249, 115, 22, 0.8)',
          isDarkMode ? 'rgba(239, 68, 68, 0.8)' : 'rgba(220, 38, 38, 0.8)',
        ],
      },
    ],
  }

  return (
    <div className={`min-h-screen transition-colors duration-200 ${isDarkMode ? 'dark bg-gray-900' : 'bg-gray-100'}`}>
      <div className="container mx-auto p-4">
        <div className="flex justify-between items-center mb-8">
          <Button onClick={() => window.history.back()} variant="outline" className={`flex items-center ${isDarkMode ? 'text-white border-gray-600 hover:bg-gray-800' : 'text-gray-800 border-gray-300 hover:bg-gray-200'}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
        <h1 className={`text-3xl font-bold text-center mb-12 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Class {id} Dashboard</h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <Card className={`col-span-1 lg:col-span-2 ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800'}`}>
            <CardHeader>
              <CardTitle className={isDarkMode ? 'text-white' : 'text-gray-800'}>Average Marks Per Subject (CAT 1, CAT 2, CAT 3)</CardTitle>
            </CardHeader>
            <CardContent className="h-[400px]">
              <Bar data={subjectMarksData} options={chartOptions} />
            </CardContent>
          </Card>

          <Card className={isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800'}>
            <CardHeader>
              <CardTitle className={isDarkMode ? 'text-white' : 'text-gray-800'}>Top 5 Students</CardTitle>
            </CardHeader>
            <CardContent className="h-[400px]">
              <Bar
                data={top5StudentsData}
                options={{
                  ...chartOptions,
                  indexAxis: 'y',
                  plugins: {
                    ...chartOptions.plugins,
                    legend: {
                      display: false,
                    },
                  },
                }}
              />
            </CardContent>
          </Card>

          <Card className={isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800'}>
            <CardHeader>
              <CardTitle className={isDarkMode ? 'text-white' : 'text-gray-800'}>Student Classification</CardTitle>
            </CardHeader>
            <CardContent className="h-[400px]">
              <Pie 
                data={pieChartData} 
                options={{
                  ...chartOptions,
                  plugins: {
                    ...chartOptions.plugins,
                    legend: {
                      position: 'bottom',
                      labels: {
                        color: isDarkMode ? '#e0e0e0' : '#333333',
                        font: {
                          size: 12,
                          weight: 'bold',
                        },
                      },
                    },
                  },
                }}
              />
            </CardContent>
          </Card>
        </div>

        <Card className={isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800'}>
          <CardHeader>
            <CardTitle className={isDarkMode ? 'text-white' : 'text-gray-800'}>Student Classification Table</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="w-full border-collapse">
                <thead>
                  <tr className={isDarkMode ? 'bg-gray-700' : 'bg-gray-100'}>
                    <th className="p-2 text-left border-b border-gray-200 dark:border-gray-600">Roll Number</th>
                    <th className="p-2 text-left border-b border-gray-200 dark:border-gray-600">Name</th>
                    <th className="p-2 text-left border-b border-gray-200 dark:border-gray-600">Average Mark</th>
                    <th className="p-2 text-left border-b border-gray-200 dark:border-gray-600">Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {studentsWithClassification.map((student) => (
                    <tr key={student.rollno} className={isDarkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}>
                      <td className="p-2 border-b border-gray-200 dark:border-gray-600">{student.rollno}</td>
                      <td className="p-2 border-b border-gray-200 dark:border-gray-600">{student.name}</td>
                      <td className="p-2 border-b border-gray-200 dark:border-gray-600">{student.average_mark.toFixed(2)}</td>
                      <td className="p-2 border-b border-gray-200 dark:border-gray-600">{student.classification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

