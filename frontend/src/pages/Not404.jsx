'use client'

import React, { useEffect, useState } from 'react'
import { motion, useAnimation } from 'framer-motion'
import { Link } from 'react-router-dom'

export const Not404 = () => {
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 })
  const controls = useAnimation()

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight })
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    controls.start(i => ({
      x: Math.random() * windowSize.width,
      y: Math.random() * windowSize.height,
      transition: { duration: 10 + Math.random() * 20, repeat: Infinity, repeatType: 'reverse' }
    }))
  }, [windowSize, controls])

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-100 to-gray-200 flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background floating elements */}
      {[...Array(20)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-4 h-4 bg-blue-200 rounded-full"
          initial={{ x: Math.random() * windowSize.width, y: Math.random() * windowSize.height }}
          animate={controls}
          custom={i}
        />
      ))}

      <motion.h1
        className="text-8xl font-bold text-gray-800 mb-8"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <motion.span
          className="inline-block"
          animate={{
            rotateY: [0, 360],
          }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          4
        </motion.span>
        <motion.span
          className="inline-block"
          animate={{
            scale: [1, 1.2, 1],
            color: ['#2563EB', '#DC2626', '#2563EB'],
          }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          0
        </motion.span>
        <motion.span
          className="inline-block"
          animate={{
            rotateY: [0, -360],
          }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          4
        </motion.span>
      </motion.h1>

      {/* <motion.div
        className="relative w-80 h-80 mb-8"
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <img
          src="https://i.imgflip.com/7uh4mf.jpg" // New working classroom meme
          alt="404 Classroom Meme"
          layout="fill"
          objectFit="contain"
          className="rounded-lg shadow-lg"
        />
      </motion.div> */}

      <motion.p
        className="text-xl text-gray-600 mb-8 text-center max-w-md"
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
      >
        “The page you’re looking for got detention and isn’t allowed out yet. If you find it, tell it to report back to class immediately!”
      </motion.p>

      <motion.div
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Link to="/" className="bg-blue-500 text-white px-8 py-4 rounded-full font-semibold text-lg shadow-lg hover:bg-blue-600 transition duration-300 inline-block">
          Teleport Back to Class
        </Link>
      </motion.div>
    </div>
  )
}
