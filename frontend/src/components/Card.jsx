import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'


export const Card = ({ t1, t2, sub }) => {
  return (
    <Link to={`/nwhm/home/${sub}`} className="block w-full group max-w-md no-underline">
      <motion.div 
        className="rounded-lg border bg-gradient-to-br from-white to-gray-100 dark:from-gray-700 dark:to-gray-800 text-card-foreground shadow-lg transition-all duration-300 hover:shadow-xl"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        <div className="p-6">
          <h3 className="text-2xl font-semibold leading-none tracking-tight text-gray-800 dark:text-gray-100">{t1}</h3>
          <p className="mt-2 text-base text-gray-600 dark:text-gray-300">{t2}</p>
          <motion.div 
            className="mt-4 flex items-center text-sm font-medium text-blue-600 dark:text-blue-400"
            whileHover={{ x: 4 }}
          >
            View Data
            <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-2" />
          </motion.div>
        </div>
      </motion.div>
    </Link>
  )
}

