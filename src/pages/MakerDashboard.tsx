import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { LogOut, PlusCircle, LayoutDashboard, Edit, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Quiz {
    id: string;
    title: string;
    description: string;
    is_published: boolean;
    created_at: string;
}

export default function MakerDashboard() {
    const [quizzes, setQuizzes] = useState<Quiz[]>([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        fetchQuizzes();
    }, []);

    const fetchQuizzes = async () => {
        try {
            setLoading(true);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data, error } = await supabase
                .from('quizzes')
                .select('*')
                .eq('maker_id', user.id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            setQuizzes(data || []);
        } catch (err) {
            console.error('Error fetching quizzes:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSignOut = async () => {
        await supabase.auth.signOut();
    };

    const handleCreateNew = () => {
        navigate('/maker/quiz/new');
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>
            {/* Sidebar */}
            <aside className="fluent-acrylic" style={{ width: '250px', borderRight: '1px solid var(--fluent-neutral-30)', padding: '24px 16px', display: 'flex', flexDirection: 'column' }}>
                <h1 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--fluent-blue-10)', marginBottom: '32px', display: 'flex', alignItems: 'center' }}>
                    <LayoutDashboard size={24} style={{ marginRight: '8px' }} />
                    Quiz Maker
                </h1>

                <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button className="fluent-button fluent-button-secondary" style={{ justifyContent: 'flex-start', border: 'none', backgroundColor: 'var(--fluent-neutral-30)' }}>
                        My Quizzes
                    </button>
                    <button onClick={handleCreateNew} className="fluent-button fluent-button-secondary" style={{ justifyContent: 'flex-start', border: 'none' }}>
                        <PlusCircle size={18} style={{ marginRight: '8px' }} /> Create New
                    </button>
                </nav>

                <button
                    onClick={handleSignOut}
                    className="fluent-button fluent-button-secondary"
                    style={{ justifyContent: 'center', marginTop: 'auto', border: 'none', color: 'var(--fluent-error)' }}
                >
                    <LogOut size={16} style={{ marginRight: '8px' }} /> Sign Out
                </button>
            </aside>

            {/* Main Content */}
            <main style={{ flex: 1, padding: '32px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h2 style={{ fontSize: '28px', fontWeight: 600 }}>Dashboard Overview</h2>
                    <button onClick={handleCreateNew} className="fluent-button fluent-button-primary">
                        <PlusCircle size={18} style={{ marginRight: '8px' }} /> Create Quiz
                    </button>
                </div>

                {loading ? (
                    <div>Loading quizzes...</div>
                ) : quizzes.length === 0 ? (
                    <div className="fluent-card" style={{ textAlign: 'center', padding: '48px' }}>
                        <h3 style={{ marginBottom: '16px' }}>No quizzes yet</h3>
                        <p style={{ color: 'var(--fluent-neutral-80)', marginBottom: '24px' }}>Create your first quiz to get started.</p>
                        <button onClick={handleCreateNew} className="fluent-button fluent-button-primary">Create Quiz</button>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px' }}>
                        {quizzes.map((quiz) => (
                            <div key={quiz.id} className="fluent-card" style={{ display: 'flex', flexDirection: 'column' }}>
                                <div style={{ flex: 1 }}>
                                    <h3 style={{ fontSize: '18px', marginBottom: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{quiz.title}</h3>
                                    <p style={{ color: 'var(--fluent-neutral-80)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                        {quiz.description || 'No description provided.'}
                                    </p>
                                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px', fontSize: '13px' }}>
                                        <span style={{
                                            padding: '2px 8px',
                                            borderRadius: '12px',
                                            backgroundColor: quiz.is_published ? 'var(--fluent-success)' : 'var(--fluent-neutral-30)',
                                            color: quiz.is_published ? 'white' : 'var(--fluent-neutral-90)'
                                        }}>
                                            {quiz.is_published ? 'Published' : 'Draft'}
                                        </span>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                                    <button onClick={() => navigate(`/maker/quiz/${quiz.id}`)} className="fluent-button fluent-button-secondary" style={{ flex: 1 }}>
                                        <Edit size={16} style={{ marginRight: '4px' }} /> Edit
                                    </button>
                                    {quiz.is_published && (
                                        <button
                                            onClick={() => window.open(`/quiz/${quiz.id}`, '_blank')}
                                            className="fluent-button fluent-button-secondary"
                                            style={{ flex: 1, color: 'var(--fluent-blue-10)', borderColor: 'var(--fluent-blue-10)' }}
                                        >
                                            <ExternalLink size={16} style={{ marginRight: '4px' }} /> View
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
