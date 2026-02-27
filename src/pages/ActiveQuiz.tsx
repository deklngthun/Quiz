import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Clock } from 'lucide-react';

interface Option {
    id: string;
    text: string;
}

interface Question {
    id: string;
    text: string;
    points: number;
    image_url?: string;
    options: Option[];
}

export default function ActiveQuiz() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const takerName = location.state?.takerName || 'Anonymous User';

    const [quizDetails, setQuizDetails] = useState<any>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<Record<string, string>>({}); // questionId -> optionId

    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!id) return;
        fetchQuizData();
    }, [id]);

    useEffect(() => {
        if (timeLeft === null || submitting) return;

        if (timeLeft <= 0) {
            handleSubmit(); // Auto-submit when time is up
            return;
        }

        const timerId = setInterval(() => {
            setTimeLeft(prev => prev !== null ? prev - 1 : null);
        }, 1000);

        return () => clearInterval(timerId);
    }, [timeLeft, submitting]);

    const fetchQuizData = async () => {
        try {
            // 1. Fetch Quiz details
            const { data: quizData, error: quizError } = await supabase
                .from('quizzes')
                .select('title, time_limit, is_published')
                .eq('id', id)
                .single();

            if (quizError || !quizData.is_published) throw new Error('Quiz not found or not published');

            setQuizDetails(quizData);
            setTimeLeft(quizData.time_limit * 60); // Convert minutes to seconds

            // 2. Fetch Questions and Options (Excluding is_correct for takers)
            const { data: qData, error: qError } = await supabase
                .from('questions')
                .select(`
          id, text, points, order_index, image_url,
          options (id, text)
        `)
                .eq('quiz_id', id)
                .order('order_index');

            if (qError) throw qError;

            setQuestions(qData || []);

        } catch (err) {
            console.error(err);
            alert('Unable to load quiz. It may not exist or is not published yet.');
            navigate('/');
        } finally {
            setLoading(false);
        }
    };

    const handleOptionSelect = (questionId: string, optionId: string) => {
        setAnswers(prev => ({
            ...prev,
            [questionId]: optionId
        }));
    };

    const handleSubmit = async () => {
        try {
            setSubmitting(true);

            // We need to calculate the score. To do this securely without exposing answers to the frontend during the test, 
            // we'd typically send just the `answers` map to a backend function (Edge Function) which evaluates it.
            // For this purely client-side MVP leveraging RLS, we'll fetch the correct answers right now to grade it, 
            // then insert the submission.

            // 1. Fetch correct answers map
            const { data: optionsData, error: optError } = await supabase
                .from('options')
                .select('id, question_id, is_correct, questions!inner(quiz_id)')
                .eq('questions.quiz_id', id);

            if (optError) throw optError;

            // 2. Grade
            let score = 0;
            let totalPoints = 0;

            const correctAnswersMap = new Map();
            optionsData.forEach((opt: any) => {
                if (opt.is_correct) correctAnswersMap.set(opt.question_id, opt.id);
            });

            questions.forEach(q => {
                totalPoints += q.points;
                if (answers[q.id] === correctAnswersMap.get(q.id)) {
                    score += q.points;
                }
            });

            // 3. Insert submission
            const { error: subError } = await supabase
                .from('submissions')
                .insert({
                    quiz_id: id,
                    taker_name: takerName,
                    score,
                    total_points: totalPoints,
                    answers
                }).select().single();

            if (subError) throw subError;

            // 4. Navigate to result
            navigate(`/quiz/${id}/result`, {
                state: {
                    score,
                    totalPoints,
                    takerName
                },
                replace: true
            });

        } catch (err: any) {
            console.error('Submission error:', err);
            alert('Failed to submit quiz results.');
            setSubmitting(false); // only re-enable if failed
        }
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>Loading Assessment...</div>;
    if (!quizDetails || questions.length === 0) return <div style={{ padding: '32px', textAlign: 'center' }}>No questions available for this quiz.</div>;

    const currentQuestion = questions[currentQuestionIndex];
    const isLastQuestion = currentQuestionIndex === questions.length - 1;
    const progressPercent = ((currentQuestionIndex) / questions.length) * 100;

    return (
        <div style={{ minHeight: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>
            {/* Header */}
            <header className="fluent-acrylic" style={{ position: 'sticky', top: 0, padding: '16px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--fluent-neutral-30)', zIndex: 10 }}>
                <h1 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>{quizDetails.title}</h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                    <span style={{ fontSize: '14px', color: 'var(--fluent-neutral-80)', fontWeight: 500 }}>
                        Candidate: {takerName}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', color: (timeLeft !== null && timeLeft < 60) ? 'var(--fluent-error)' : 'inherit', fontWeight: 600 }}>
                        <Clock size={18} style={{ marginRight: '8px' }} />
                        {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
                    </div>
                </div>
            </header>

            {/* Progress Bar */}
            <div style={{ height: '4px', backgroundColor: 'var(--fluent-neutral-30)', width: '100%' }}>
                <div style={{ height: '100%', backgroundColor: 'var(--fluent-blue-10)', width: `${progressPercent}%`, transition: 'width 0.3s ease' }}></div>
            </div>

            <main style={{ padding: '32px', maxWidth: '800px', margin: '0 auto' }}>

                <div className="fluent-card" style={{ marginBottom: '24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>
                                <span style={{ color: 'var(--fluent-neutral-70)', marginRight: '8px' }}>{currentQuestionIndex + 1}.</span>
                                {currentQuestion.text}
                            </h2>
                            <span style={{ fontSize: '14px', color: 'var(--fluent-neutral-80)', backgroundColor: 'var(--fluent-neutral-20)', padding: '4px 12px', borderRadius: '16px', fontWeight: 600, border: '1px solid var(--fluent-neutral-30)' }}>
                                {currentQuestion.points} {currentQuestion.points === 1 ? 'Point' : 'Points'}
                            </span>
                        </div>

                        {currentQuestion.image_url && (
                            <div style={{ marginTop: '16px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--fluent-neutral-30)', alignSelf: 'flex-start' }}>
                                <img
                                    src={currentQuestion.image_url}
                                    alt="Question Context"
                                    style={{ display: 'block', maxWidth: '100%', maxHeight: '300px', objectFit: 'contain' }}
                                />
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {currentQuestion.options.map(opt => {
                            const isSelected = answers[currentQuestion.id] === opt.id;
                            return (
                                <label
                                    key={opt.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        padding: '16px',
                                        borderRadius: '8px',
                                        border: `2px solid ${isSelected ? 'var(--fluent-blue-10)' : 'var(--fluent-neutral-40)'}`,
                                        backgroundColor: isSelected ? 'rgba(0, 120, 212, 0.05)' : 'transparent',
                                        cursor: 'pointer',
                                        transition: 'all 0.1s ease'
                                    }}
                                >
                                    <input
                                        type="radio"
                                        name={`question_${currentQuestion.id}`}
                                        checked={isSelected}
                                        onChange={() => handleOptionSelect(currentQuestion.id, opt.id)}
                                        style={{ accentColor: 'var(--fluent-blue-10)', width: '20px', height: '20px', marginRight: '16px' }}
                                    />
                                    <span style={{ fontSize: '16px' }}>{opt.text}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <button
                        onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                        disabled={currentQuestionIndex === 0}
                        className="fluent-button fluent-button-secondary"
                    >
                        Previous
                    </button>

                    {isLastQuestion ? (
                        <button
                            onClick={handleSubmit}
                            disabled={submitting}
                            className="fluent-button fluent-button-primary"
                            style={{ backgroundColor: 'var(--fluent-success)', borderColor: 'var(--fluent-success)' }}
                        >
                            {submitting ? 'Submitting...' : 'Submit Assessment'}
                        </button>
                    ) : (
                        <button
                            onClick={() => setCurrentQuestionIndex(prev => Math.min(questions.length - 1, prev + 1))}
                            className="fluent-button fluent-button-primary"
                        >
                            Next Question
                        </button>
                    )}
                </div>

            </main>
        </div>
    );
}
