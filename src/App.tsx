import React, { useState, useEffect, useRef } from 'react';
import { 
  Timer, 
  CheckCircle2, 
  XCircle, 
  RotateCcw, 
  Play, 
  Check, 
  Trophy, 
  Volume2, 
  VolumeX, 
  Info,
  Award,
  HelpCircle,
  Sparkles,
  ChevronRight,
  ArrowRight,
  User,
  Phone,
  BookOpen,
  Calendar
} from 'lucide-react';
import { questions, extratableQuestions } from './questions';
import { sound } from './utils/audio';
import { BaseQuestion, QuizLevel } from './types';
import { SigmaLogo } from './components/SigmaLogo';
import { KlimMascot } from './components/KlimMascot';

// Redirect link for enroll button, loaded from Vite environment variables (with a default fallback)
const ENROLL_URL = (import.meta as any).env.VITE_ENROLL_URL || 'https://sigma-school.ru/training';

export default function App() {
  // We now run only the extra-table (out-of-table) multiplication test inside this applet.
  const testMode = 'extratable';

  // Game states: 'welcome' | 'playing' | 'result'
  const [gameState, setGameState] = useState<'welcome' | 'playing' | 'result'>('welcome');
  
  const activeQuestions = questions;

  // Real-time answers list.
  const [selectedAnswers, setSelectedAnswers] = useState<(string | null)[]>(new Array(activeQuestions.length).fill(null));
  
  // Active focused index (for focus ring and auto-scroll)
  const [focusedIdx, setFocusedIdx] = useState<number>(0);
  
  // Timer state (2 minutes = 120 seconds)
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  
  // Interactive detail review on results screen
  const [reviewIdx, setReviewIdx] = useState<number | null>(null);

  // References to input elements or question cards for scrolling
  const questionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  // Registration Modal state
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState<boolean>(false);
  const [parentName, setParentName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [studentName, setStudentName] = useState<string>('');
  const [isFormSubmitted, setIsFormSubmitted] = useState<boolean>(false);

  // Reset states when starting quiz
  const handleStartQuiz = () => {
    sound.playTick();
    setSelectedAnswers(new Array(questions.length).fill(null));
    setFocusedIdx(0);
    setTimeLeft(120);
    setReviewIdx(null);
    setGameState('playing');
    
    // Smoothly focus first input after state set
    setTimeout(() => {
      inputsRef.current[0]?.focus();
    }, 150);
  };

  // Sound toggle logic
  const toggleMute = () => {
    const newState = !isMuted;
    setIsMuted(newState);
    sound.setMuted(newState);
  };

  // Safe input handler for children
  const handleInputChange = (idx: number, value: string) => {
    // Keep only digits in user input for math answer
    const cleaned = value.replace(/[^\d]/g, '');
    const updated = [...selectedAnswers];
    updated[idx] = cleaned === '' ? null : cleaned;
    setSelectedAnswers(updated);
  };

  // Keyboard and fluid text entry flow
  const handleInputKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Auto-advance to next question if exists
      if (idx < activeQuestions.length - 1) {
        const nextIdx = idx + 1;
        setFocusedIdx(nextIdx);
        inputsRef.current[nextIdx]?.focus();
        questionRefs.current[nextIdx]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      } else {
        // If it's the last question, blur the input
        inputsRef.current[idx]?.blur();
        // Option to finish is clear
      }
    } else if (e.key === 'ArrowDown') {
      if (idx < activeQuestions.length - 1) {
        e.preventDefault();
        const nextIdx = idx + 1;
        setFocusedIdx(nextIdx);
        inputsRef.current[nextIdx]?.focus();
        questionRefs.current[nextIdx]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }
    } else if (e.key === 'ArrowUp') {
      if (idx > 0) {
        e.preventDefault();
        const prevIdx = idx - 1;
        setFocusedIdx(prevIdx);
        inputsRef.current[prevIdx]?.focus();
        questionRefs.current[prevIdx]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }
    }
  };

  // Stable countdown timer interval
  useEffect(() => {
    let intervalId: any = null;
    if (gameState === 'playing') {
      intervalId = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalId);
            sound.playFinish(); 
            handleEndQuiz(); // Submit automatically when time is up
            return 0;
          }
          sound.playTick();
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [gameState, activeQuestions]);

  // Ensure volume configuration fits State on mount/change
  useEffect(() => {
    sound.setMuted(isMuted);
  }, [isMuted]);

  // Submit test and trigger results screen
  const handleEndQuiz = () => {
    sound.playFinish();
    setGameState('result');
  };

  // Grade calculation and stats summary constructor
  const getStatistics = () => {
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;

    const reviewerAnswers = activeQuestions.map((q, idx) => {
      const selected = selectedAnswers[idx];
      const isCorrectValue = selected ? selected.trim() === q.correctAnswer : false;

      if (selected === null) {
        unansweredCount++;
      } else if (isCorrectValue) {
        correctCount++;
      } else {
        incorrectCount++;
      }

      return {
        questionTitle: q.title,
        correctAnswer: q.correctAnswer,
        selectedAnswer: selected,
        isCorrect: isCorrectValue
      };
    });

    const total = activeQuestions.length;
    const percentage = Math.round((correctCount / total) * 100);

    // Criteria boundaries:
    // < 35 correct answers -> level C (recommend Level C and suggest enroll)
    // >= 35 correct answers -> everything is super, child knows everything
    let level: QuizLevel = 'C';
    if (correctCount >= 35) {
      level = 'A';
    } else {
      level = 'C';
    }

    // Sequence streak calculation
    let currentStreak = 0;
    let maxStreak = 0;
    reviewerAnswers.forEach((ans) => {
      if (ans.isCorrect) {
        currentStreak++;
        if (currentStreak > maxStreak) {
          maxStreak = currentStreak;
        }
      } else {
        currentStreak = 0;
      }
    });

    return {
      correctCount,
      incorrectCount,
      unansweredCount,
      percentage,
      level,
      maxStreak,
      reviewerAnswers,
      timeSpentSeconds: 120 - timeLeft
    };
  };

  const stats = getStatistics();

  // Duration parser helper
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentName || !phone) return;
    setIsFormSubmitted(true);
    setTimeout(() => {
      // close modal after some seconds or let them close it
    }, 4000);
  };

  const triggerResetEnrollForm = () => {
    setParentName('');
    setPhone('');
    setStudentName('');
    setIsFormSubmitted(false);
    setIsEnrollModalOpen(true);
  };

  return (
    <div id="quiz-container" className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans text-slate-800">
      
      {/* Universal header banner */}
      <header className="bg-white border-b border-slate-200 py-4 px-6 sticky top-0 z-40 shadow-xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between text-slate-900 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 text-white rounded-xl p-2 md:p-2.5 shadow-md flex items-center justify-center font-display font-extrabold text-xl leading-none select-none">
              <span>∑</span>
            </div>
            <div>
              <h1 className="font-display font-black text-sm md:text-xl text-slate-900 tracking-tight leading-tight">
                Тренинг устного счета
              </h1>
              <p className="text-[10px] md:text-xs text-slate-400 font-medium">
                Тест по внетабличным вычислениям
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sigma School Custom SVG Logo on the Right */}
            <div className="hidden sm:flex items-center bg-slate-50/80 px-3.5 py-1.5 rounded-2xl border border-slate-200 mr-2 shadow-xs">
              <SigmaLogo width={120} height={26} />
            </div>

            {/* Audio Toggle Control */}
            <button
              id="sound-toggle-btn"
              onClick={toggleMute}
              className={`p-2.5 md:p-3 rounded-xl transition-all border shrink-0 ${
                isMuted 
                  ? 'border-rose-100 bg-rose-50 text-rose-500 hover:bg-rose-100' 
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
              title={isMuted ? 'Включить звук' : 'Выключить звук'}
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Sticky dashboard bar for Active Playing - ONLY during 'playing' state */}
      {gameState === 'playing' && (
        <div className="sticky top-[64px] z-30 bg-white/95 backdrop-blur-md border-b border-indigo-150 py-3 px-4 shadow-md transition-all">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-800">
            {/* Left information */}
            <div className="flex items-center gap-4 text-xs font-bold font-mono">
              <div className="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-xl border border-indigo-100/40">
                <HelpCircle size={14} className="text-indigo-500" />
                <span>Решено: {selectedAnswers.filter(a => a !== null).length} из {activeQuestions.length}</span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 text-slate-600 px-2.5 py-1.5 rounded-xl border border-slate-200">
                <span>Вопрос: #{focusedIdx + 1}</span>
              </div>
            </div>

            {/* Right block countdown and submit */}
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 bg-indigo-55 text-indigo-950 border border-indigo-100 font-extrabold px-4 py-2 rounded-2xl font-mono text-base shrink-0 select-none animate-pulse-slow">
                <Timer size={18} className="text-indigo-600" />
                <span>⏱️ Времени осталось: {formatTime(timeLeft)}</span>
              </div>

              <button
                id="header-submit-btn"
                onClick={handleEndQuiz}
                className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-5 rounded-xl transition-all shadow-md hover:shadow-lg active:scale-98 text-xs md:text-sm cursor-pointer"
              >
                Отправить тест
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Arena */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-8 flex flex-col justify-center">

        {/* 1. WELCOME/START SCREEN WITH MASCOT KLIM */}
        {gameState === 'welcome' && (
          <div id="screen-welcome" className="bg-white rounded-[40px] shadow-xl p-8 md:p-12 text-center flex flex-col items-center mx-auto transition-all w-full max-w-2xl border border-slate-100 mt-4 animate-fade-in">
            
            {/* Klim Mascot SVG Illustration */}
            <div className="mb-6 relative">
              <div className="absolute inset-0 bg-orange-100 rounded-full blur-2xl opacity-40 scale-125"></div>
              <div className="relative z-10 bg-slate-50 rounded-full p-4 border border-slate-100 shadow-xs animate-bounce-slow">
                <KlimMascot width={150} height={150} />
              </div>
            </div>

            <div className="text-center mb-8">
              <h2 className="font-display font-black text-3xl md:text-4xl text-slate-900 mb-6 tracking-tight leading-tight">
                Привет! Я Клим.
              </h2>
              <div className="h-1.5 w-16 bg-indigo-500 mx-auto rounded-full mb-6"></div>
              
              <div className="space-y-4 text-base md:text-lg text-slate-600 max-w-md mx-auto leading-relaxed">
                <p>
                  Давай проверим, как ты умеешь умножать <strong>вне</strong> таблицы умножения!
                </p>
                <p className="font-medium text-slate-700">
                  Тебя ждут <span className="font-extrabold text-indigo-600 font-mono">40 примеров</span>. На всё задание есть <span className="font-extrabold text-slate-900 font-mono">2 минуты</span>.
                </p>
                <p className="text-sm text-slate-500 mt-2">
                  Старайся отвечать быстро и внимательно. Если какой-то пример покажется сложным, не переживай — просто двигайся дальше.
                </p>
                <p className="font-semibold text-indigo-600 text-lg">
                  Удачи!
                </p>
              </div>
            </div>

            {/* Hint about keyboard navigation duplicated on start screen */}
            <div className="w-full max-w-md bg-indigo-50/50 rounded-2xl p-4.5 border border-indigo-100/80 text-left mb-6 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-16 h-16 bg-indigo-100/30 rounded-full -mr-6 -mt-6"></div>
              <h3 className="font-display font-extrabold text-sm text-indigo-950 flex items-center gap-1.5 mb-1 select-none">
                <Sparkles size={14} className="text-indigo-500" />
                Как решать примеры:
              </h3>
              <p className="text-indigo-900 text-xs leading-relaxed">
                Вписывай свой ответ в поле каждого примера. Чтобы перейти к следующему вопросу, просто нажми клавишу <kbd className="font-mono bg-white px-1.5 py-0.5 rounded border border-indigo-200">Enter</kbd> на клавиатуре или стрелку <kbd className="bg-white px-1 py-0.5 rounded border border-indigo-200">↓</kbd>!
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3 w-full max-w-md">
              <button
                id="start-quiz-btn"
                onClick={handleStartQuiz}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-lg md:text-xl font-bold py-4 px-10 rounded-2xl shadow-xl hover:shadow-2xl active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer w-full"
              >
                <Play fill="currentColor" size={16} />
                Начать выполнение теста
              </button>
            </div>
          </div>
        )}

        {/* 2. ACTIVE QUIZ PLAYING SCREEN (Google Form list layout - Children type answers!) */}
        {gameState === 'playing' && (
          <div id="screen-playing" className="w-full max-w-2xl mx-auto flex flex-col gap-6 animate-fade-in pb-16">
            
            {/* Context help card */}
            <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-200 flex flex-col gap-3 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-indigo-50 rounded-full -mr-8 -mt-8 -z-10"></div>
              <h3 className="font-display font-black text-lg text-slate-800 flex items-center gap-2">
                <Sparkles size={18} className="text-indigo-500" />
                Решай примеры подряд
              </h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed">
                Вписывай свой ответ в поле каждого примера. Чтобы перейти к следующему вопросу, просто нажми клавишу <kbd className="font-mono bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300">Enter</kbd> на клавиатуре или стрелку <kbd className="bg-slate-100 px-1 py-0.5 rounded border border-slate-300">↓</kbd>!
              </p>
            </div>

            {/* Vertical list of question elements */}
            <div className="flex flex-col gap-4">
              {activeQuestions.map((question, qIdx) => {
                const answerValue = selectedAnswers[qIdx];
                const isFocused = focusedIdx === qIdx;

                return (
                  <div
                    key={qIdx}
                    ref={(el) => (questionRefs.current[qIdx] = el)}
                    onClick={() => {
                      setFocusedIdx(qIdx);
                      inputsRef.current[qIdx]?.focus();
                    }}
                    className={`bg-white rounded-3xl p-6 shadow-xs border transition-all duration-200 cursor-pointer text-left relative ${
                      isFocused 
                        ? 'border-indigo-500 ring-2 ring-indigo-500/15 shadow-md' 
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Active dynamic target bar on left edge */}
                    {isFocused && (
                      <div className="absolute left-0 top-6 bottom-6 w-1 bg-indigo-500 rounded-r-lg" />
                    )}

                    {/* Question Meta Row */}
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className={`text-xs font-mono font-black py-1 px-3 rounded-full ${
                        answerValue !== null 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        Пример {qIdx + 1} из {activeQuestions.length}
                      </span>
                      
                      {answerValue !== null && (
                        <span className="text-xs text-emerald-600 font-bold font-mono flex items-center gap-1.5 bg-emerald-50/50 px-2 py-0.5 rounded-lg border border-emerald-150">
                          <Check size={12} className="stroke-[3]" /> Ответ записан
                        </span>
                      )}
                    </div>

                    {/* Left aligned question math block with live direct input field */}
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="font-display font-black text-4xl text-slate-900 select-none font-mono italic">
                        {question.title} = 
                      </div>
                      
                      <div className="relative">
                        <input
                          ref={(el) => (inputsRef.current[qIdx] = el)}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="?"
                          value={answerValue || ""}
                          onChange={(e) => handleInputChange(qIdx, e.target.value)}
                          onKeyDown={(e) => handleInputKeyDown(qIdx, e)}
                          className={`w-32 text-center py-2 px-3 border-2 font-mono font-black text-3xl rounded-2xl focus:outline-hidden transition-all shadow-inner ${
                            answerValue !== null
                              ? 'bg-white border-indigo-400 text-indigo-700 focus:border-indigo-600'
                              : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-indigo-500 focus:bg-white'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Form Action Buttons */}
            <div className="py-10 text-center border-t border-slate-200 flex flex-col items-center gap-4">
              <button
                id="bottom-submit-btn"
                onClick={handleEndQuiz}
                className="w-full max-w-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xl font-bold py-5 px-10 rounded-2xl shadow-xl hover:shadow-2xl transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-3 border border-emerald-700"
              >
                <CheckCircle2 size={24} />
                Завершить тест и проверить ответы
              </button>
              <p className="text-slate-400 text-xs">
                Убедись, что все примеры решены. Твои результаты будут оценены и выведены в удобном отчете.
              </p>
            </div>
          </div>
        )}

        {/* 3. COMPREHENSIVE DIAGNOSTIC RESULT SCREEN */}
        {gameState === 'result' && (
          <div id="screen-result" className="flex flex-col gap-6 w-full max-w-4xl mx-auto mt-4 animate-fade-in pb-16">
            
            {/* Top Score Summary Banner Card */}
            <div className="bg-white rounded-[40px] p-8 md:p-12 shadow-xl border border-slate-100 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full -mr-16 -mt-16 -z-10 opacity-60"></div>
              
              <div className="flex flex-col items-center text-center">
                
                {/* Custom smile icon based on achievement */}
                <div id="result-badge" className="text-7xl mb-4 select-none animate-pulse-slow">
                  {stats.correctCount < 35 ? '🚀' : '🏆'}
                </div>

                {/* Level Specific Title and Supporting Text */}
                <div className="max-w-xl mx-auto mb-8">
                  {stats.correctCount < 35 ? (
                    <>
                      <h2 className="text-3xl font-black text-slate-900 mb-4">
                        🎯 Рекомендован тренинг устного счёта уровня C
                      </h2>
                      <p className="text-slate-600 text-sm md:text-base leading-relaxed">
                        Для закрепления материала и обретения полной уверенности в вычислениях за пределами таблицы умножения мы рекомендуем систематизировать знания на уровне C.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="text-3xl font-black text-slate-900 mb-4">
                        🏆 Высокий уровень подготовки
                      </h2>
                      <p className="text-emerald-700 font-extrabold text-sm md:text-base leading-relaxed">
                        Всё вообще супер и ребёнок всё знает! Навыки быстрого внетабличного счёта развиты отлично.
                      </p>
                    </>
                  )}
                </div>

                {/* Plain stats display directly in center */}
                <div className="w-full max-w-sm bg-slate-50 border border-slate-150 rounded-3xl p-6 shadow-inner mb-6">
                  <div className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">
                    Правильных ответов
                  </div>
                  <div id="final-score" className="text-6xl font-black text-indigo-600 font-mono tracking-tight">
                    {stats.correctCount} <span className="text-2xl text-slate-400 font-normal">из {activeQuestions.length}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-2 font-mono">
                    Результат: {stats.percentage}% • Время счёта: {formatTime(stats.timeSpentSeconds)}
                  </div>
                </div>

                {/* Friendly parent recommendation section inside the card */}
                <div className="w-full max-w-2xl text-left border-t border-slate-100 pt-6 mt-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono block mb-3">
                    Рекомендация по обучению
                  </span>
                  
                  {stats.correctCount < 35 ? (
                    <div className="bg-slate-50 border border-slate-150 rounded-2xl p-5 text-sm leading-relaxed text-slate-800 font-medium">
                      <p>
                        Результаты теста показывают, что ребёнку стоит сделать упор на освоение приёмов внетабличного умножения (уровень C). Если вы ранее уже успешно прошли базовый тест на табличное умножение, то этот тренинг станет идеальным следующим шагом для развития навыков быстрого счёта и уверенности в сложных вычислениях.
                      </p>
                      
                      {/* Parent Actions */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <a
                          href={ENROLL_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-amber-300 hover:bg-amber-400 text-black font-extrabold py-2 px-4 rounded-xl text-xs transition-all shadow-sm cursor-pointer inline-flex items-center gap-1.5 border border-amber-400"
                        >
                          Записаться на тренинг
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 border border-emerald-150 rounded-2xl p-5 text-sm leading-relaxed text-emerald-950 font-medium">
                      <p>
                        Тестирование пройдено успешно. Ученик в совершенстве владеет навыками внетабличного умножения. Дополнительное обучение по данному направлению не требуется.
                      </p>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Assessment Grid Card - "Карта ответов" */}
            <div className="bg-white rounded-[40px] p-6 md:p-10 shadow-xl border border-slate-100">
              <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-100 gap-4 mb-6">
                <div className="text-left">
                  <h4 className="font-display font-black text-xl text-slate-800">
                    Карта ответов
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Кликни на любой пример ниже, чтобы детально просмотреть решение и твой ответ!
                  </p>
                </div>
                
                {/* Stats indicators legend */}
                <div className="flex items-center gap-3 text-xs font-bold shrink-0">
                  <span className="flex items-center gap-1.5 text-slate-500">
                    <span className="w-3.5 h-3.5 rounded bg-emerald-500 block shrink-0"></span>
                    <span>Верно ({stats.correctCount})</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-500">
                    <span className="w-3.5 h-3.5 rounded bg-rose-500 block shrink-0"></span>
                    <span>Неверно ({stats.incorrectCount})</span>
                  </span>
                  {stats.unansweredCount > 0 && (
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="w-3.5 h-3.5 rounded bg-slate-300 block shrink-0"></span>
                      <span>Пропущено ({stats.unansweredCount})</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Grid of question results */}
              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-2 mb-6">
                {stats.reviewerAnswers.map((item, idx) => {
                  let badgeBg = "bg-emerald-50 border-emerald-250 text-emerald-700 hover:bg-emerald-100/80";
                  if (item.selectedAnswer === null) {
                    badgeBg = "bg-slate-100 border-slate-300 text-slate-500 hover:bg-slate-200";
                  } else if (!item.isCorrect) {
                    badgeBg = "bg-rose-50 border-rose-250 text-rose-700 hover:bg-rose-100/80";
                  }

                  const isActive = reviewIdx === idx;

                  return (
                    <button
                      key={idx}
                      onClick={() => setReviewIdx(isActive ? null : idx)}
                      className={`py-3 px-1.5 text-xs font-mono font-black rounded-xl border text-center transition-all cursor-pointer ${badgeBg} ${
                        isActive ? 'ring-4 ring-indigo-500 border-transparent scale-105' : ''
                      }`}
                      title={`Пример ${idx + 1}`}
                    >
                      <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-mono mb-0.5">#{idx + 1}</div>
                      <div className="truncate font-mono">{item.questionTitle}</div>
                    </button>
                  );
                })}
              </div>

              {/* Detail Review of Selected Question */}
              {reviewIdx !== null && (
                <div className="bg-indigo-50/50 border border-indigo-100 rounded-3xl p-6 transition-all text-left animate-fade-in">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-xs font-mono text-indigo-600 font-bold uppercase tracking-widest">
                      ПОДРОБНЫЙ РАЗБОР ПРИМЕРА №{reviewIdx + 1}
                    </span>
                    <button
                      onClick={() => setReviewIdx(null)}
                      className="text-slate-500 hover:text-slate-800 text-xs font-bold px-3 py-1.5 rounded-xl bg-white shadow-3xs border border-slate-200 transition-all cursor-pointer"
                    >
                      Снять выбор
                    </button>
                  </div>

                  <div className="bg-white/80 border border-indigo-100/60 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div>
                      <div className="text-xs text-slate-400 uppercase tracking-widest font-mono mb-1">Пример:</div>
                      <div className="font-display font-black text-4xl text-slate-900 tracking-tight italic font-mono col-span-5">
                        {stats.reviewerAnswers[reviewIdx].questionTitle} = <span className="text-indigo-600 font-mono font-black">{stats.reviewerAnswers[reviewIdx].correctAnswer}</span>
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-150 text-center min-w-[120px]">
                        <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-mono">Твой ответ</span>
                        <span className={`text-xl font-black font-mono block mt-1 ${
                          stats.reviewerAnswers[reviewIdx].selectedAnswer === null
                            ? 'text-slate-400 italic'
                            : stats.reviewerAnswers[reviewIdx].isCorrect
                              ? 'text-emerald-600'
                              : 'text-rose-600 line-through'
                        }`}>
                          {stats.reviewerAnswers[reviewIdx].selectedAnswer || 'Пропущен'}
                        </span>
                      </div>

                      <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-150 text-center min-w-[120px]">
                        <span className="block text-[9px] uppercase tracking-wider text-indigo-500 font-mono">Правильно</span>
                        <span className="text-xl font-black text-indigo-800 font-display font-mono block mt-1">
                          {stats.reviewerAnswers[reviewIdx].correctAnswer}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick action controls - В конце вместо вернуться на главную кнопка Записаться */}
            <div className="flex flex-col sm:flex-row gap-4 pt-4 mb-10 w-full">
              <button
                id="retry-btn"
                onClick={handleStartQuiz}
                className="flex-1 bg-indigo-600 text-white hover:bg-indigo-700 font-extrabold py-4.5 px-6 rounded-2xl transition-all shadow-xl hover:shadow-2xl active:scale-98 flex items-center justify-center gap-2.5 cursor-pointer text-base md:text-lg border border-indigo-700"
              >
                <RotateCcw size={18} />
                Пройти диагностику заново
              </button>
              
              <a
                id="register-bottom-btn"
                href={ENROLL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-slate-50 text-black border border-slate-300 font-extrabold py-4.5 px-8 rounded-2xl transition-all active:scale-98 cursor-pointer text-sm flex items-center justify-center shadow-xs gap-2 shrink-0 md:text-base"
              >
                <Award size={18} className="text-indigo-600 animate-pulse-slow" />
                Записаться на тренинг
              </a>
            </div>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="py-6 px-6 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2">
          <span>
            © {new Date().getFullYear()} Тренинг устного счета «Сигма». Разработано для автоматического анализа и развития устного счёта.
          </span>
          <div className="flex gap-4">
            <span>Всего заданий: {activeQuestions.length}</span>
            <span>Таймер: 2:00 мин</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
