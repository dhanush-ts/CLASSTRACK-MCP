'use client'

import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import ReactMarkdown from 'react-markdown' // Import react-markdown for Markdown rendering
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from '@/api'

export const Resources = () => {
  const [question, setQuestion] = useState('')
  const [response, setResponse] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault() // Prevent the form from reloading the page
    if (!question.trim()) return

    setIsLoading(true)

    try {
      const res = await fetch(`${api}features/query/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fileID: "general",
          question: question,
        }),
      })

      if (!res.ok) {
        throw new Error('Failed to fetch')
      }

      const data = await res.json()
      setResponse(data)
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setIsLoading(false)
    }
  }, [question])

  return (
    <div className="min-h-screen p-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-3xl mx-auto"
      >
        <h1 className="text-2xl font-bold mb-8 text-indigo-800">Smart tutor</h1>
        <form onSubmit={handleSubmit} className="mb-8">
          <div className="flex gap-4">
            <Input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about ant topic ..."
              className="flex-grow"
            />
            <Button type="submit" disabled={isLoading || !question.trim()}>
              {isLoading ? 'Loading...' : 'Ask'}
            </Button>
          </div>
        </form>

        {isLoading ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <p className="text-center text-gray-600">Loading...</p>
          </motion.div>
        ) : response ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="mb-8">
              <CardHeader>
                <CardTitle>Answer</CardTitle>
              </CardHeader>
              <CardContent>
                <ReactMarkdown className="prose prose-indigo">{response.detail}</ReactMarkdown>
              </CardContent>
            </Card>

            {response.resources && (
              <Card>
                <CardHeader>
                  <CardTitle>Resources</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {Object.entries(response.resources).map(([title, url], index) => (
                      <motion.li
                        className='rounded border'
                        key={index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                      >
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {title}
                        </a>
                      </motion.li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </motion.div>
        ) : null}
      </motion.div>
    </div>
  )
}