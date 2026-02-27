import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function QuizPortal() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [name, setName] = useState('');

    const handleStart = (e: any) => {
        e.preventDefault();
        if (name.trim()) {
            // In a real app, we might create a session in the DB here
            navigate(`/quiz/${id}/active`, { state: { takerName: name } });
        }
    };

    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: 'var(--fluent-neutral-20)' }}>
            <div className="fluent-card fluent-acrylic" style={{ width: '100%', maxWidth: '400px', textAlign: 'center' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 600, color: 'var(--fluent-blue-10)', marginBottom: '8px' }}>
                    Welcome to the Assessment
                </h1>
                <p style={{ color: 'var(--fluent-neutral-80)', marginBottom: '24px' }}>
                    Please enter your name to begin.
                </p>

                <form onSubmit={handleStart} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <input
                            type="text"
                            className="fluent-input"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            placeholder="Your Full Name"
                        />
                    </div>

                    <button
                        type="submit"
                        className="fluent-button fluent-button-primary"
                        style={{ padding: '10px', fontSize: '16px' }}
                    >
                        Start Quiz
                    </button>
                </form>
            </div>
        </div>
    );
}
