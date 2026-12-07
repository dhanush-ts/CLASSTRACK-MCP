"use client"

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, AlertCircle, MessageSquare } from 'lucide-react';
import { api } from "@/api";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { 
      staggerChildren: 0.1
    }
  }
};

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
};

export const Feedback = ({ id }) => {
  const [feedbackData, setFeedbackData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFeedback = async () => {
      try {
        const jwt = JSON.parse(localStorage.getItem('jwt'));
        if (!jwt) {
          throw new Error('No JWT token found');
        }

        const response = await fetch(`${api}features/feedback/${id}/`, {
          headers: {
            'Authorization': `Bearer ${jwt}`
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch feedback');
        }

        const data = await response.json();
        setFeedbackData(data);
        setLoading(false);
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    };

    fetchFeedback();
  }, [id]);

  const getInitials = () => {
    return "AS"; 
  };

  const getRatingDistribution = () => {
    if (!feedbackData || !Array.isArray(feedbackData.feedback)) return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  
    feedbackData.feedback.forEach((item) => {
      const rating = Math.round(item.rating); 
      if (rating >= 1 && rating <= 5) {
        distribution[rating]++;
      }
    });
  
    return distribution;
  };

  if (loading) {
    return (
      <Card className="w-full max-w-3xl mx-auto bg-gradient-to-r from-blue-50 to-white dark:from-gray-900 dark:to-gray-800">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-24 mb-4 bg-blue-200 dark:bg-blue-700" />
          <Skeleton className="h-4 w-full mb-2 bg-blue-100 dark:bg-blue-800" />
          <Skeleton className="h-4 w-full mb-2 bg-blue-100 dark:bg-blue-800" />
          <Skeleton className="h-4 w-3/4 bg-blue-100 dark:bg-blue-800" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full max-w-3xl mx-auto bg-red-50 dark:bg-red-900 border-red-200 dark:border-red-700">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-red-600 dark:text-red-400 flex items-center">
            <AlertCircle className="w-6 h-6 mr-2" />
            Error
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-red-600 dark:text-red-400">Failed to load feedback: {error}</p>
        </CardContent>
      </Card>
    );
  }

  const ratingDistribution = getRatingDistribution();

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <Card className="w-full bg-gradient-to-r from-blue-50 to-white dark:from-gray-900 dark:to-gray-800 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6">
          <CardTitle className="text-2xl font-bold">Student Feedback</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <motion.div className="flex flex-col md:flex-row items-center justify-between mb-8" variants={itemVariants}>
            <div className="text-center md:text-left mb-4 md:mb-0">
              <span className="text-5xl font-extrabold text-blue-600 dark:text-blue-400">
                {feedbackData.overall_rating !== null ? feedbackData.overall_rating.toFixed(1) : 0}
              </span>
              <span className="ml-2 text-2xl text-gray-500 dark:text-gray-400">/ 5</span>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Based on {feedbackData.feedback.length} reviews</p>
            </div>
            <div className="flex-1 max-w-md w-full">
              {[5, 4, 3, 2, 1].map((rating) => (
                <motion.div key={rating} className="flex items-center mb-1" variants={itemVariants}>
                  <span className="text-sm text-gray-600 dark:text-gray-400 w-3">{rating}</span>
                  <Star className="w-4 h-4 text-yellow-400 ml-1 mr-2" fill="currentColor" />
                  <Progress 
                    value={(ratingDistribution[rating] / feedbackData.feedback.length) * 100}
                    className="h-2 w-full max-w-[200px] bg-blue-100 dark:bg-blue-900" 
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-400 ml-2">{ratingDistribution[rating]}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Summary Section */}
          <motion.div 
            className="mb-8 p-4 bg-blue-100 dark:bg-blue-900 rounded-lg shadow-inner"
            variants={itemVariants}
          >
            <h3 className="text-xl font-semibold text-blue-700 dark:text-blue-300 mb-2 flex items-center">
              <MessageSquare className="w-5 h-5 mr-2" />
              Summary
            </h3>
            <p className="text-gray-700 dark:text-gray-300">{feedbackData.summary}</p>
          </motion.div>

          <AnimatePresence>
            <motion.div className="space-y-6" variants={containerVariants}>
              {feedbackData.feedback.map((item, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <Card className="bg-white dark:bg-gray-800 shadow-md hover:shadow-lg transition-shadow duration-300">
                    <CardContent className="p-4">
                      <div className="flex items-start">
                        <Avatar className="w-10 h-10 mr-4">
                          <AvatarFallback className="bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400">
                            {getInitials()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center">
                              <span className="font-semibold text-gray-700 dark:text-gray-300 mr-2">Anonymous Student</span>
                            </div>
                            <div className="flex">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-5 h-5 ${
                                    i < Math.round(item.rating) ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600'
                                  }`}
                                  fill="currentColor"
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-gray-600 dark:text-gray-400">{item.comment}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
};

