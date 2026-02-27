import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Save, Check, Plus, Trash2, Globe, Image as ImageIcon } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface Option {
    id: string;
    text: string;
    is_correct: boolean;
}

interface Question {
    id: string;
    text: string;
    points: number;
    order_index: number;
    options: Option[];
    image_url?: string;
    image_file?: File;
}

export default function QuizEditor() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isNew = id === 'new';

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [timeLimit, setTimeLimit] = useState(10);
    const [isPublished, setIsPublished] = useState(false);
    const [questions, setQuestions] = useState<Question[]>([]);

    const [loading, setLoading] = useState(!isNew);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isNew) {
            fetchQuiz();
        }
    }, [id]);

    const fetchQuiz = async () => {
        try {
            setLoading(true);

            // Fetch quiz details
            const { data: quizData, error: quizError } = await supabase
                .from('quizzes')
                .select('*')
                .eq('id', id)
                .single();

            if (quizError) throw quizError;

            setTitle(quizData.title);
            setDescription(quizData.description || '');
            setTimeLimit(quizData.time_limit);
            setIsPublished(quizData.is_published);

            // Fetch questions and options
            const { data: questionsData, error: questionsError } = await supabase
                .from('questions')
                .select(`
          id, text, points, order_index, image_url,
          options (id, text, is_correct)
        `)
                .eq('quiz_id', id)
                .order('order_index');

            if (questionsError) throw questionsError;

            // Ensure options are also ordered nicely (if possible, though order not strictly guaranteed by DB fetch without option order col, let's just use as is or sort by id initially)
            const formattedQuestions: Question[] = questionsData.map((q: any) => ({
                ...q,
                options: q.options || []
            }));

            setQuestions(formattedQuestions);

        } catch (err) {
            console.error('Error fetching quiz:', err);
            alert('Failed to load quiz.');
            navigate('/maker/dashboard');
        } finally {
            setLoading(false);
        }
    };

    const generateTempId = () => `temp_${Date.now()}_${Math.random()}`;

    const handleAddQuestion = () => {
        setQuestions([
            ...questions,
            {
                id: generateTempId(),
                text: '',
                points: 1,
                order_index: questions.length,
                options: [
                    { id: generateTempId(), text: '', is_correct: false },
                    { id: generateTempId(), text: '', is_correct: false },
                ]
            }
        ]);
    };

    const handleRemoveQuestion = (questionId: string) => {
        setQuestions(questions.filter(q => q.id !== questionId));
    };

    const handleUpdateQuestion = (id: string, field: keyof Question, value: any) => {
        setQuestions(questions.map(q => q.id === id ? { ...q, [field]: value } : q));
    };

    const handleImageUpload = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const tempUrl = URL.createObjectURL(file);
            setQuestions(questions.map(q => q.id === id ? { ...q, image_file: file, image_url: tempUrl } : q));
        }
    };

    const handleRemoveImage = (id: string) => {
        setQuestions(questions.map(q => q.id === id ? { ...q, image_file: undefined, image_url: undefined } : q));
    };

    const handleAddOption = (questionId: string) => {
        setQuestions(questions.map(q => {
            if (q.id === questionId) {
                return {
                    ...q,
                    options: [...q.options, { id: generateTempId(), text: '', is_correct: false }]
                };
            }
            return q;
        }));
    };

    const handleRemoveOption = (questionId: string, optionId: string) => {
        setQuestions(questions.map(q => {
            if (q.id === questionId) {
                return {
                    ...q,
                    options: q.options.filter(o => o.id !== optionId)
                };
            }
            return q;
        }));
    };

    const handleUpdateOption = (questionId: string, optionId: string, field: keyof Option, value: any) => {
        setQuestions(questions.map(q => {
            if (q.id === questionId) {
                const newOptions = q.options.map(o => {
                    if (o.id === optionId) {
                        return { ...o, [field]: value };
                    }
                    // If setting is_correct to true, maybe we want to uncheck others? Wait, MCQ can have multiple correct or single. We'll allow multiple for flexibility or strictly single. Let's make it single correct for simplicity if they use radio later, but UI uses checkboxes for options so it supports multiple if they want. Let's stick to true/false as is.
                    return o;
                });
                return { ...q, options: newOptions };
            }
            return q;
        }));
    };

    const setCorrectOptionExclusive = (questionId: string, optionId: string) => {
        setQuestions(questions.map(q => {
            if (q.id === questionId) {
                const newOptions = q.options.map(o => ({
                    ...o,
                    is_correct: o.id === optionId
                }));
                return { ...q, options: newOptions };
            }
            return q;
        }));
    }

    const handleSave = async (publish: boolean = isPublished) => {
        if (!title.trim()) {
            alert('Please enter a quiz title.');
            return;
        }

        try {
            setSaving(true);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Not authenticated');

            let currentQuizId = id;

            // 1. Save or Update Quiz metadata
            const quizPayload = {
                maker_id: user.id,
                title,
                description,
                time_limit: timeLimit,
                is_published: publish
            };

            if (isNew) {
                const { data, error } = await supabase.from('quizzes').insert(quizPayload).select().single();
                if (error) throw error;
                currentQuizId = data.id;
            } else {
                const { error } = await supabase.from('quizzes').update(quizPayload).eq('id', currentQuizId);
                if (error) throw error;
            }

            setIsPublished(publish);

            // 2. Handle Questions and Options (Simplified approach: Delete all existing questions & options, insert new ones to handle order/changes easily, though not most efficient for huge quizzes, it's fine for simple ones)

            if (!isNew && currentQuizId) {
                // Delete existing (cascade should handle options if fk constraint was set properly, we did set on delete cascade)
                await supabase.from('questions').delete().eq('quiz_id', currentQuizId);
            }

            // Insert new ones
            for (let i = 0; i < questions.length; i++) {
                const q = questions[i];
                let finalImageUrl = q.image_url;

                // Handle image upload if there's a new file
                if (q.image_file) {
                    const fileExt = q.image_file.name.split('.').pop();
                    const fileName = `${currentQuizId}/${uuidv4()}.${fileExt}`;

                    const { error: uploadError } = await supabase.storage
                        .from('question-images')
                        .upload(fileName, q.image_file, { cacheControl: '3600', upsert: true });

                    if (uploadError) {
                        console.error('Error uploading image:', uploadError);
                        alert(`Failed to upload image for question ${i + 1}`);
                    } else {
                        const { data: publicUrlData } = supabase.storage
                            .from('question-images')
                            .getPublicUrl(fileName);
                        finalImageUrl = publicUrlData.publicUrl;
                    }
                }

                const { data: newQ, error: qError } = await supabase.from('questions').insert({
                    quiz_id: currentQuizId,
                    text: q.text,
                    points: q.points,
                    order_index: i,
                    image_url: finalImageUrl
                }).select().single();

                if (qError) throw qError;

                // Insert options
                const optionsToInsert = q.options.map(o => ({
                    question_id: newQ.id,
                    text: o.text,
                    is_correct: o.is_correct
                }));

                if (optionsToInsert.length > 0) {
                    const { error: oError } = await supabase.from('options').insert(optionsToInsert);
                    if (oError) throw oError;
                }
            }

            alert('Quiz saved successfully!');

            if (isNew) {
                navigate(`/maker/quiz/${currentQuizId}`, { replace: true });
            } else {
                // Refetch to get actual IDs instead of temp IDs
                fetchQuiz();
            }

        } catch (err: any) {
            console.error('Error saving quiz:', err);
            alert(`Failed to save quiz: ${err.message}`);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{ padding: '32px', textAlign: 'center' }}>Loading Quiz Details...</div>;

    return (
        <div style={{ padding: '32px', maxWidth: '800px', margin: '0 auto', backgroundColor: 'var(--fluent-neutral-20)', minHeight: '100vh' }}>
            <button
                onClick={() => navigate('/maker/dashboard')}
                className="fluent-button fluent-button-secondary"
                style={{ marginBottom: '24px', backgroundColor: 'transparent', border: 'none', paddingLeft: 0 }}
            >
                ← Back to Dashboard
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '28px', fontWeight: 600 }}>
                    {isNew ? 'Create New Quiz' : `Editing Quiz`}
                </h2>
                {isPublished && (
                    <span style={{ backgroundColor: 'var(--fluent-success)', color: 'white', padding: '4px 12px', borderRadius: '12px', fontSize: '14px', display: 'flex', alignItems: 'center' }}>
                        <Globe size={14} style={{ marginRight: '6px' }} /> Published
                    </span>
                )}
            </div>

            {/* Quiz Settings */}
            <div className="fluent-card" style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '18px', marginBottom: '16px', borderBottom: '1px solid var(--fluent-neutral-30)', paddingBottom: '8px' }}>Quiz Settings</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600 }}>Quiz Title</label>
                        <input
                            type="text"
                            className="fluent-input"
                            placeholder="e.g. JavaScript Fundamentals"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600 }}>Description</label>
                        <textarea
                            className="fluent-input"
                            placeholder="Brief description of the quiz"
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        ></textarea>
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600 }}>Time Limit (minutes)</label>
                        <input
                            type="number"
                            className="fluent-input"
                            value={timeLimit}
                            onChange={(e) => setTimeLimit(parseInt(e.target.value) || 0)}
                            min={1}
                            style={{ width: '150px' }}
                        />
                    </div>
                </div>
            </div>

            {/* Questions List */}
            <div className="fluent-card" style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--fluent-neutral-30)', paddingBottom: '8px' }}>
                    <h3 style={{ fontSize: '18px' }}>Questions ({questions.length})</h3>
                    <button onClick={handleAddQuestion} className="fluent-button fluent-button-secondary" style={{ padding: '4px 12px' }}>
                        <Plus size={16} style={{ marginRight: '4px' }} /> Add Question
                    </button>
                </div>

                {questions.length === 0 ? (
                    <p style={{ color: 'var(--fluent-neutral-80)', fontSize: '14px', textAlign: 'center', padding: '24px 0' }}>No questions added yet. Click "Add Question" to begin.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                        {questions.map((q, qIndex) => (
                            <div key={q.id} style={{ backgroundColor: 'var(--fluent-neutral-10)', border: '1px solid var(--fluent-neutral-40)', padding: '16px', borderRadius: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                                    <h4 style={{ margin: 0, fontWeight: 600 }}>Question {qIndex + 1}</h4>
                                    <button onClick={() => handleRemoveQuestion(q.id)} style={{ background: 'none', border: 'none', color: 'var(--fluent-error)', cursor: 'pointer' }}>
                                        <Trash2 size={18} />
                                    </button>
                                </div>

                                <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
                                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <input
                                            className="fluent-input"
                                            placeholder="Enter question text..."
                                            value={q.text}
                                            onChange={(e) => handleUpdateQuestion(q.id, 'text', e.target.value)}
                                        />

                                        {/* Image Upload/Display Area */}
                                        <div style={{ padding: '12px', border: '1px dashed var(--fluent-neutral-40)', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                                            {q.image_url ? (
                                                <div style={{ position: 'relative', display: 'inline-block' }}>
                                                    <img src={q.image_url} alt="Question Graphic" style={{ height: '60px', borderRadius: '4px', border: '1px solid var(--fluent-neutral-30)' }} />
                                                    <button
                                                        onClick={() => handleRemoveImage(q.id)}
                                                        style={{ position: 'absolute', top: '-6px', right: '-6px', background: 'var(--fluent-error)', color: 'white', border: 'none', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '12px' }}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <label htmlFor={`img_upload_${q.id}`} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', color: 'var(--fluent-blue-10)', fontSize: '14px', fontWeight: 600 }}>
                                                        <ImageIcon size={16} /> Attach Image (Optional)
                                                    </label>
                                                    <input
                                                        id={`img_upload_${q.id}`}
                                                        type="file"
                                                        accept="image/*"
                                                        style={{ display: 'none' }}
                                                        onChange={(e) => handleImageUpload(q.id, e)}
                                                    />
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div style={{ width: '120px' }}>
                                        <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--fluent-neutral-70)', marginBottom: '4px', display: 'block' }}>Points</label>
                                        <input
                                            type="number"
                                            className="fluent-input"
                                            placeholder="1"
                                            title="Points for correct answer"
                                            value={q.points}
                                            onChange={(e) => handleUpdateQuestion(q.id, 'points', parseInt(e.target.value) || 0)}
                                            min={1}
                                        />
                                    </div>
                                </div>

                                {/* Options */}
                                <div style={{ marginLeft: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--fluent-neutral-80)' }}>Options (Select the correct one)</label>
                                    {q.options.map((opt, oIndex) => (
                                        <div key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <input
                                                type="radio"
                                                name={`correct_${q.id}`}
                                                checked={opt.is_correct}
                                                onChange={() => setCorrectOptionExclusive(q.id, opt.id)}
                                                style={{ accentColor: 'var(--fluent-blue-10)', width: '16px', height: '16px', cursor: 'pointer' }}
                                            />
                                            <input
                                                className="fluent-input"
                                                placeholder={`Option ${oIndex + 1}`}
                                                value={opt.text}
                                                onChange={(e) => handleUpdateOption(q.id, opt.id, 'text', e.target.value)}
                                                style={{ flex: 1, padding: '4px 8px' }}
                                            />
                                            <button
                                                onClick={() => handleRemoveOption(q.id, opt.id)}
                                                disabled={q.options.length <= 2}
                                                style={{ background: 'none', border: 'none', color: 'var(--fluent-neutral-70)', cursor: q.options.length <= 2 ? 'not-allowed' : 'pointer' }}
                                                title={q.options.length <= 2 ? "Minimum 2 options required" : "Remove Option"}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                    <button
                                        onClick={() => handleAddOption(q.id)}
                                        className="fluent-button fluent-button-secondary"
                                        style={{ alignSelf: 'flex-start', padding: '4px 8px', fontSize: '12px', marginTop: '8px' }}>
                                        <Plus size={14} style={{ marginRight: '4px' }} /> Add Option
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="fluent-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    {isPublished && !isNew && (
                        <p style={{ margin: 0, fontSize: '14px', color: 'var(--fluent-neutral-80)' }}>
                            <strong>Share Link:</strong> {window.location.origin}/quiz/{id}
                        </p>
                    )}
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <button
                        onClick={() => handleSave(false)}
                        disabled={saving}
                        className="fluent-button fluent-button-secondary"
                    >
                        <Save size={16} style={{ marginRight: '6px' }} /> {saving ? 'Saving...' : 'Save Draft'}
                    </button>
                    <button
                        onClick={() => handleSave(true)}
                        disabled={saving}
                        className="fluent-button fluent-button-primary"
                        style={{ backgroundColor: 'var(--fluent-success)', borderColor: 'var(--fluent-success)' }}
                    >
                        <Check size={16} style={{ marginRight: '6px' }} /> {isPublished ? 'Update Published' : 'Publish Quiz'}
                    </button>
                </div>
            </div>
        </div>
    );
}
