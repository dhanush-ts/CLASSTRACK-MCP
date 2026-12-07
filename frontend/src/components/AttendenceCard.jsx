import React from 'react'
import { motion } from 'framer-motion'
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar'
import 'react-circular-progressbar/dist/styles.css'
import { AlertTriangle, CheckCircle } from 'lucide-react'

// Wrapping the CircularProgressbar with motion.div instead
const MotionCircularProgressbarWrapper = motion.div

export const AttendanceCard = ({ t1, t2 }) => {
  const formattedPercentage = Math.round(t2)
  const isLowAttendance = formattedPercentage < 75

  return (
    <motion.div
      className="w-full max-w-sm rounded-xl border bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 text-card-foreground shadow-lg hover:shadow-xl transition-shadow duration-300"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="p-6">
        <div className="flex flex-col sm:flex-row items-center justify-between space-y-4 sm:space-y-0">
          <div className="text-center sm:text-left">
            <h3 className="text-2xl font-bold leading-none tracking-tight text-gray-800 dark:text-gray-100 mb-2">
              {t1}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Overall Attendance
            </p>
          </div>
          <div className="relative h-32 w-32">
            {/* Wrapping the ProgressBar with motion.div */}
            <MotionCircularProgressbarWrapper
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <CircularProgressbar
                value={formattedPercentage}
                text={`${formattedPercentage}%`}
                styles={buildStyles({
                  textSize: '1rem',
                  pathColor: isLowAttendance ? '#ef4444' : '#10b981',
                  textColor: isLowAttendance ? '#ef4444' : '#10b981',
                  trailColor: '#e2e8f0',
                })}
              />
            </MotionCircularProgressbarWrapper>

            <motion.div
              className="absolute -top-2 -right-2"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.5 }}
            >
              {isLowAttendance ? (
                <div className="bg-red-100 dark:bg-red-900 p-2 rounded-full">
                  <AlertTriangle className="h-6 w-6 text-red-500 dark:text-red-400" />
                </div>
              ) : (
                <div className="bg-green-100 dark:bg-green-900 p-2 rounded-full">
                  <CheckCircle className="h-6 w-6 text-green-500 dark:text-green-400" />
                </div>
              )}
            </motion.div>
          </div>
        </div>
        <motion.div
          className="mt-6 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <p
            className={`text-lg font-semibold ${
              isLowAttendance
                ? 'text-red-500 dark:text-red-400'
                : 'text-green-500 dark:text-green-400'
            }`}
          >
            {isLowAttendance
              ? 'Attendance Needs Improvement'
              : 'Good Attendance Record'}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
            {isLowAttendance
              ? 'Try to improve your attendance to avoid academic issues.'
              : 'Keep up the good work! Regular attendance contributes to academic success.'}
          </p>
        </motion.div>
      </div>
    </motion.div>
  )
}
