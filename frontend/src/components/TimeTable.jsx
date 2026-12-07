'use client'

import React, { useState, useEffect, useMemo } from "react"
import { MoreHorizontal, ChevronUp, ChevronDown, Pencil, FileText, Download, Search, Save, Upload, AlertCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { api } from "../api"

const MotionTableRow = motion(TableRow)

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { 
      staggerChildren: 0.05
    }
  }
}

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: { 
    y: 0, 
    opacity: 1,
    transition: { 
      type: "spring",
      stiffness: 100
    }
  }
}

export const TimeTable = ({ examData, teacher = false, id }) => {
  const [sortColumn, setSortColumn] = useState(null)
  const [sortDirection, setSortDirection] = useState("asc")
  const [searchTerm, setSearchTerm] = useState("")
  const [exams, setExams] = useState(examData)
  const [selectedExam, setSelectedExam] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editedSecured, setEditedSecured] = useState({})
  const [examTypeFilter, setExamTypeFilter] = useState("ALL")
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState(null)
  const [uploadExamType, setUploadExamType] = useState("")
  const [uploadTotalMarks, setUploadTotalMarks] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const jwt = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem("jwt") || "null") : null

  useEffect(() => {
    const filteredData = examData.filter((exam) => {
      const examName = exam.exam?.toString().toLowerCase() || ""
      const studentName = exam.student?.name?.toString().toLowerCase() || ""
      const secured = exam.secured?.toString().toLowerCase() || ""
      const total = exam.total?.toString().toLowerCase() || ""
      const percentage = exam.secured && exam.total
        ? ((exam.secured / exam.total) * 100).toFixed(2)
        : ""

      const searchTermLower = searchTerm.toLowerCase()

      const matchesSearch = 
        examName.includes(searchTermLower) ||
        studentName.includes(searchTermLower) ||
        secured.includes(searchTermLower) ||
        total.includes(searchTermLower) ||
        percentage.includes(searchTermLower)

      const matchesExamType = examTypeFilter === "ALL" || exam.exam === examTypeFilter

      return matchesSearch && matchesExamType
    })
    setExams(filteredData)
  }, [searchTerm, examData, examTypeFilter])

  const sortedAndFilteredData = useMemo(() => {
    return exams.sort((a, b) => {
      if (!sortColumn) return 0

      let valueA = a[sortColumn]
      let valueB = b[sortColumn]

      if (sortColumn === "student.name") {
        valueA = a.student?.name
        valueB = b.student?.name
      }

      if (valueA < valueB) return sortDirection === "asc" ? -1 : 1
      if (valueA > valueB) return sortDirection === "asc" ? 1 : -1
      return 0
    })
  }, [exams, sortColumn, sortDirection])

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("asc")
    }
  }

  const SortIcon = ({ column }) => {
    if (sortColumn !== column) return null
    return sortDirection === "asc" ? (
      <ChevronUp className="ml-2 h-4 w-4" />
    ) : (
      <ChevronDown className="ml-2 h-4 w-4" />
    )
  }

  const handleEdit = async (examId) => {
    if (editingId === examId) {
      setIsLoading(true)
      setError(null)
      try {
        const url = `${api}student/mark/${examId}/`
        const body = {
          secured: editedSecured[examId],
          total: 100,
        }

        const res = await fetch(url, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${jwt}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        })

        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`)
        }

        setExams(exams.map(exam => 
          exam.id === examId ? { ...exam, secured: editedSecured[examId] } : exam
        ))
        setEditingId(null)
      } catch (error) {
        console.error("There was an error with the request:", error)
        setError("Failed to update exam result. Please try again.")
      } finally {
        setIsLoading(false)
      }
    } else {
      setEditingId(examId)
      setEditedSecured(prev => ({ ...prev, [examId]: exams.find(e => e.id === examId).secured }))
    }
  }

  const handleDownload = (type) => {
    switch (type) {
      case 'results':
        const csvContent = [
          ["Student Name", "Exam", "Secured", "Total", "Percentage", "Status"],
          ...sortedAndFilteredData.map(exam => [
            exam.student?.name || 'N/A',
            exam.exam || 'N/A',
            exam.secured || 'N/A',
            exam.total || 'N/A',
            exam.secured && exam.total ? ((exam.secured / exam.total) * 100).toFixed(2) + '%' : 'N/A',
            exam.secured && exam.total ? (exam.secured / exam.total >= 0.5 ? 'PASS' : 'FAIL') : 'N/A'
          ])
        ].map(row => row.join(",")).join("\n")

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
        const link = document.createElement("a")
        if (link.download !== undefined) {
          const url = URL.createObjectURL(blob)
          link.setAttribute("href", url)
          link.setAttribute("download", "exam_results.csv")
          link.style.visibility = 'hidden'
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
        }
        break

      case 'template':
        fetch(`${api}student/mark/excel/${id}/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json',
          },
        })
          .then(response => {
            if (!response.ok) {
              throw new Error("Failed to download the Excel file")
            }
            return response.blob()
          })
          .then(blob => {
            const url = window.URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = url
            link.setAttribute("download", "mark.xlsx")
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            window.URL.revokeObjectURL(url)
          })
          .catch(error => {
            console.error("Error downloading the Excel template:", error)
            setError("Failed to download the Excel template. Please try again.")
          })
        break

      default:
        console.log("Invalid download type")
    }
  }

  const handleUpload = async (event) => {
    event.preventDefault()
    if (!uploadFile || !uploadExamType || !uploadTotalMarks) return

    setIsLoading(true)
    setError(null)

    const formData = new FormData()
    formData.append('file', uploadFile)
    formData.append('exam', uploadExamType)
    formData.append('total', uploadTotalMarks)

    try {
      const response = await fetch(`${api}student/mark/excel/${id}/`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Upload failed')
      }

      console.log('Upload successful')
      setIsUploadDialogOpen(false)
      // You might want to refresh the exam data here
    } catch (error) {
      console.error('Error uploading file:', error)
      setError("Failed to upload file. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <Card className="w-full mx-auto bg-gradient-to-r from-blue-50 to-white dark:from-gray-900 dark:to-gray-800 shadow-lg">
        <CardHeader className="border-b border-blue-200 dark:border-blue-800">
          <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">Exam Results Dashboard</CardTitle>
          <CardDescription className="text-blue-500 dark:text-blue-300">View and manage student exam results</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <motion.div 
            className="flex flex-col sm:flex-row justify-between items-center mb-6 space-y-4 sm:space-y-0"
            variants={itemVariants}
          >
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-400" />
              <Input
                placeholder="Search exams..."
                value={searchTerm}
                onChange={(e) => {
                  e.preventDefault()
                  setSearchTerm(e.target.value)
                }}
                className="pl-10 w-full sm:w-[250px] border-blue-200 dark:border-blue-800 focus:border-blue-500 dark:focus:border-blue-400"
              />
            </div>
            <Select value={examTypeFilter} onValueChange={setExamTypeFilter}>
              <SelectTrigger className="w-full sm:w-[180px] border-blue-200 dark:border-blue-800">
                <SelectValue placeholder="Select exam type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Exams</SelectItem>
                <SelectItem value="CAT 1">CAT 1</SelectItem>
                <SelectItem value="CAT 2">CAT 2</SelectItem>
                <SelectItem value="CAT 3">CAT 3</SelectItem>
                <SelectItem value="SEM">SEM</SelectItem>
              </SelectContent>
            </Select>

            {teacher && (
              <div className="flex space-x-2">
                <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="border-green-500 hover:text-white text-white bg-green-500 hover:bg-green-600 dark:hover:bg-green-700">
                      <Upload className="mr-2 h-4 w-4" />
                      Upload Marks
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Upload Exam Marks</DialogTitle>
                      <DialogDescription>
                        Upload an Excel file with exam marks. Please ensure the file follows the correct format.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpload}>
                      <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="file" className="text-right">
                            Excel File
                          </Label>
                          <Input
                            id="file"
                            type="file"
                            onChange={(e) => setUploadFile(e.target.files[0])}
                            className="col-span-3"
                            accept=".xlsx,.xls"
                            required
                          />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="exam-type" className="text-right">
                            Exam Type
                          </Label>
                          <Select onValueChange={setUploadExamType} required>
                            <SelectTrigger className="col-span-3">
                              <SelectValue placeholder="Select exam type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="CAT 1">CAT 1</SelectItem>
                              <SelectItem value="CAT 2">CAT 2</SelectItem>
                              <SelectItem value="CAT 3">CAT 3</SelectItem>
                              <SelectItem value="SEM">SEM</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="total-marks" className="text-right">
                            Total Marks
                          </Label>
                          <Input
                            id="total-marks"
                            type="number"
                            value={uploadTotalMarks}
                            onChange={(e) => setUploadTotalMarks(e.target.value)}
                            className="col-span-3"
                            required
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button className="bg-green-500 hover:bg-green-600 text-white" type="submit" disabled={!uploadFile || !uploadExamType || !uploadTotalMarks || isLoading}>
                          {isLoading ? (
                            <>
                              <motion.div
                                className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Upload className="mr-2 h-4 w-4" />
                              Upload
                            </>
                          )}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="border-blue-500 hover:text-white text-white bg-blue-500 hover:bg-blue-600 dark:hover:bg-blue-700">
                      <Download className="mr-2 h-4 w-4" />
                      Download Options
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-56 p-0">
                    <div className="grid gap-2 p-2">
                      <Button variant="ghost" className="w-full justify-start text-left" onClick={() => handleDownload('results')}>
                        <Download className="mr-2 h-4 w-4" />
                        Export Results
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-left" onClick={() => handleDownload('template')}>
                        <Download className="mr-2 h-4 w-4" />
                        Download Template
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </motion.div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-4 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 rounded-md flex items-center"
            >
              <AlertCircle className="h-5 w-5 mr-2" />
              {error}
            </motion.div>
          )}

          <motion.div 
            className="rounded-md border border-blue-200 dark:border-blue-800 shadow-sm overflow-hidden"
            variants={itemVariants}
          >
            <Table>
              <TableHeader>
                <TableRow className="bg-blue-100 dark:bg-blue-900">
                  {teacher && (
                    <TableHead onClick={() => handleSort("student.name")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                      Student Name <SortIcon column="student.name" />
                    </TableHead>
                  )}
                  <TableHead onClick={() => handleSort("exam")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Exam <SortIcon column="exam" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("secured")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Secured <SortIcon column="secured" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("total")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Total <SortIcon column="total" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("percentage")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Percentage <SortIcon column="percentage" />
                  </TableHead>
                  <TableHead className="text-blue-600 dark:text-blue-400">Status</TableHead>
                  {teacher && <TableHead className="text-right text-blue-600 dark:text-blue-400">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {sortedAndFilteredData.length === 0 ? (
                    <MotionTableRow
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <TableCell colSpan={teacher ? 7 : 6} className="text-center py-4">
                        No results found
                      </TableCell>
                    </MotionTableRow>
                  ) : (
                    sortedAndFilteredData.map((exam, index) => {
                      const isEditing = editingId === exam.id
                      const isDataAvailable = exam.secured !== null && exam.total !== null
                      const percentage = isDataAvailable ? (exam.secured / exam.total) * 100 : null
                      const isPass = percentage !== null && percentage >= 50

                      return (
                        <MotionTableRow 
                          key={exam.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className={index % 2 === 0 ? "bg-white dark:bg-gray-900" : "bg-blue-50 dark:bg-gray-800"}
                        >
                          {teacher && <TableCell className="font-medium">{exam.student?.name || 'N/A'}</TableCell>}
                          <TableCell>{exam.exam || 'N/A'}</TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Input
                                type="number"
                                value={editedSecured[exam.id] ?? exam.secured}
                                onChange={(e) => setEditedSecured(prev => ({ ...prev, [exam.id]: Number(e.target.value) }))}
                                className="w-20"
                              />
                            ) : (
                              isDataAvailable ? exam.secured : "N/A"
                            )}
                          </TableCell>
                          <TableCell>{isDataAvailable ? exam.total : "N/A"}</TableCell>
                          <TableCell>
                            {isDataAvailable ? (
                              <div className="flex items-center">
                                <div className="w-16 bg-blue-200 dark:bg-blue-700 rounded-full h-2 mr-2">
                                  <motion.div
                                    className={`h-full rounded-full ${
                                      isPass ? "bg-blue-500" : "bg-red-500"
                                    }`}
                                    style={{ width: `${percentage}%` }}
                                    initial={{ width: 0 }}
                                    animate={{ width: `${percentage}%` }}
                                    transition={{ duration: 0.5 }}
                                  />
                                </div>
                                {percentage.toFixed(2)}%
                              </div>
                            ) : (
                              "N/A"
                            )}
                          </TableCell>
                          <TableCell>
                            {isDataAvailable ? (
                              <Badge variant={isPass ? "default" : "destructive"} className={`font-semibold ${isPass ? 'bg-blue-100 text-blue-800 hover:bg-blue-300 dark:bg-blue-900 dark:text-blue-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                                {isPass ? "PASS" : "FAIL"}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200">N/A</Badge>
                            )}
                          </TableCell>
                          {teacher && (
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                                    <span className="sr-only">Open menu</span>
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="bg-white dark:bg-gray-800 border-blue-200 dark:border-blue-700">
                                  <DropdownMenuLabel className="text-blue-700 dark:text-blue-300">Actions</DropdownMenuLabel>
                                  <DropdownMenuItem 
                                    className="text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900"
                                    onClick={() => handleEdit(exam.id)}
                                  >
                                    {isEditing ? (
                                      <>
                                        <Save className="mr-2 h-4 w-4" />
                                        Save Result
                                      </>
                                    ) : (
                                      <>
                                        <Pencil className="mr-2 h-4 w-4" />
                                        Edit Result
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <Dialog>
                                    <DialogTrigger asChild>
                                      <DropdownMenuItem
                                        className="text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900"
                                        onSelect={(event) => {
                                          event.preventDefault()
                                          setSelectedExam(exam)
                                        }}
                                      >
                                        <FileText className="mr-2 h-4 w-4" />
                                        View Details
                                      </DropdownMenuItem>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[425px]">
                                      <DialogHeader>
                                        <DialogTitle>Exam Details</DialogTitle>
                                        <DialogDescription>
                                          Detailed information about the selected exam.
                                        </DialogDescription>
                                      </DialogHeader>
                                      <div className="grid gap-4 py-4">
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Student:</label>
                                          <span className="col-span-3">{selectedExam?.student?.name}</span>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Exam:</label>
                                          <span className="col-span-3">{selectedExam?.exam}</span>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Secured:</label>
                                          <span className="col-span-3">{selectedExam?.secured}</span>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Total:</label>
                                          <span className="col-span-3">{selectedExam?.total}</span>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Percentage:</label>
                                          <span className="col-span-3">
                                            {selectedExam?.secured && selectedExam?.total
                                              ? ((selectedExam.secured / selectedExam.total) * 100).toFixed(2) + '%'
                                              : 'N/A'}
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                          <label className="text-right font-medium">Status:</label>
                                          <span className="col-span-3">
                                            {selectedExam?.secured && selectedExam?.total
                                              ? (selectedExam.secured / selectedExam.total >= 0.5 ? 'PASS' : 'FAIL')
                                              : 'N/A'}
                                          </span>
                                        </div>
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                                  <DropdownMenuSeparator className="bg-blue-200 dark:bg-blue-700" />
                                  <DropdownMenuItem className="text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900" onSelect={() => handleDownload('results')}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Download Report
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          )}
                        </MotionTableRow>
                      )
                    })
                  )}
                </AnimatePresence>
              </TableBody>
            </Table>
          </motion.div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
