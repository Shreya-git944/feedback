import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const FeedbackForm = () => {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadEventForm = async () => {
      if (!eventId) {
        setError('Missing event id.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/events/${eventId}`);
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || 'Failed to load form');
        }

        setEvent(result.event || null);
        setQuestions(result.form?.questions || []);
      } catch (err) {
        setError(err.message || 'Failed to load form');
      } finally {
        setLoading(false);
      }
    };

    loadEventForm();
  }, [eventId]);

  const handleInputChange = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!questions.length) {
      setError('No questions available for this event.');
      return;
    }

    const payloadAnswers = [];
    for (const question of questions) {
      const rawValue = answers[question.id];
      if (question.required && (rawValue === undefined || rawValue === null || rawValue === '')) {
        setError(`Please answer: ${question.label}`);
        return;
      }

      if (question.type === 'rating' && rawValue !== undefined && rawValue !== '') {
        payloadAnswers.push({
          questionId: question.id,
          ratingValue: Number(rawValue)
        });
      }

      if (question.type === 'text' && rawValue !== undefined && rawValue !== null) {
        const textValue = String(rawValue).trim();
        if (textValue || question.required) {
          payloadAnswers.push({
            questionId: question.id,
            textValue
          });
        }
      }
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          answers: payloadAnswers
        })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to submit feedback');
      }

      setSubmitted(true);
      setAnswers({});
    } catch (err) {
      setError(err.message || 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading...</div>;
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f5f5', fontFamily: 'Arial, sans-serif', padding: '20px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', maxWidth: '700px', width: '95%' }}>
        <h1 style={{ marginTop: 0, marginBottom: '8px' }}>{event?.title || 'Feedback Form'}</h1>
        {event?.description && <p style={{ color: '#555', marginTop: 0 }}>{event.description}</p>}

        {submitted && (
          <div style={{ backgroundColor: '#e8f5e9', border: '1px solid #4caf50', color: '#2e7d32', padding: '12px', borderRadius: '4px', marginBottom: '16px' }}>
            Thank you. Your response has been submitted.
          </div>
        )}

        {error && (
          <div style={{ backgroundColor: '#ffebee', border: '1px solid #f44336', color: '#c62828', padding: '12px', borderRadius: '4px', marginBottom: '16px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {questions.map((question) => (
            <div key={question.id} style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                {question.label} {question.required ? '*' : ''}
              </label>

              {question.type === 'rating' && (
                <input
                  type="number"
                  min={question.minRating ?? 1}
                  max={question.maxRating ?? 5}
                  value={answers[question.id] ?? ''}
                  onChange={(e) => handleInputChange(question.id, e.target.value)}
                  style={{ width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: '4px', boxSizing: 'border-box' }}
                />
              )}

              {question.type === 'text' && (
                <textarea
                  rows="4"
                  value={answers[question.id] ?? ''}
                  onChange={(e) => handleInputChange(question.id, e.target.value)}
                  style={{ width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: '4px', boxSizing: 'border-box', resize: 'vertical' }}
                />
              )}
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            style={{ width: '100%', padding: '12px', backgroundColor: submitting ? '#9e9e9e' : '#4caf50', color: 'white', border: 'none', borderRadius: '4px', cursor: submitting ? 'not-allowed' : 'pointer' }}
          >
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default FeedbackForm;
