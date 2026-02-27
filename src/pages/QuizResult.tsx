
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle, ArrowRight } from 'lucide-react';

export default function QuizResult() {
    const location = useLocation();
    const navigate = useNavigate();
    const { id } = useParams();

    const state = location.state;

    if (!state) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>
                <div className="fluent-card fluent-acrylic" style={{ textAlign: 'center', padding: '48px' }}>
                    <h2 style={{ marginBottom: '16px' }}>No Results Found</h2>
                    <p style={{ color: 'var(--fluent-neutral-80)', marginBottom: '24px' }}>Please complete the quiz to view your results.</p>
                    <button onClick={() => navigate(`/quiz/${id}`)} className="fluent-button fluent-button-primary">Go to Assessment Portal</button>
                </div>
            </div>
        );
    }

    const { score, totalPoints, takerName } = state;
    const percentage = totalPoints > 0 ? (score / totalPoints) * 100 : 0;

    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>
            <div className="fluent-card fluent-acrylic" style={{ width: '100%', maxWidth: '500px', textAlign: 'center' }}>

                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
                    <CheckCircle size={64} style={{ color: 'var(--fluent-success)' }} />
                </div>

                <h1 style={{ fontSize: '28px', fontWeight: 600, color: 'var(--fluent-neutral-90)', marginBottom: '8px' }}>
                    Assessment Complete!
                </h1>
                <p style={{ color: 'var(--fluent-neutral-80)', fontSize: '16px', marginBottom: '32px' }}>
                    Thank you for your time, {takerName}.
                </p>

                <div style={{
                    backgroundColor: 'var(--fluent-neutral-20)',
                    padding: '24px',
                    borderRadius: '12px',
                    marginBottom: '32px',
                    border: '1px solid var(--fluent-neutral-30)'
                }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--fluent-neutral-70)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>Your Score</h2>
                    <div style={{ fontSize: '48px', fontWeight: 700, color: 'var(--fluent-blue-10)', lineHeight: 1 }}>
                        {score} <span style={{ fontSize: '24px', color: 'var(--fluent-neutral-70)' }}>/ {totalPoints}</span>
                    </div>
                    <p style={{ marginTop: '8px', fontWeight: 600, color: percentage >= 70 ? 'var(--fluent-success)' : 'var(--fluent-warning)' }}>
                        {percentage.toFixed(0)}%
                    </p>
                </div>

                <button
                    onClick={() => navigate('/')}
                    className="fluent-button fluent-button-secondary"
                    style={{ width: '100%', padding: '12px', fontSize: '16px' }}
                >
                    Return Home <ArrowRight size={18} style={{ marginLeft: '8px' }} />
                </button>

            </div>
        </div>
    );
}
