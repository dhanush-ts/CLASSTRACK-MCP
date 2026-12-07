import React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const AttendanceDash = ({ data }) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Roll No</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Present</TableHead>
          <TableHead>Absent</TableHead>
          <TableHead>On Duty</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((student) => (
          <TableRow key={student.rollno}>
            <TableCell>{student.rollno}</TableCell>
            <TableCell>{student.name}</TableCell>
            <TableCell>{student.present}</TableCell>
            <TableCell>{student.absent}</TableCell>
            <TableCell>{student.OD}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

