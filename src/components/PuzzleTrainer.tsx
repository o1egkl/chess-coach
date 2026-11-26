import React, { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import { DrawShape } from 'chessground/draw';
import confetti from 'canvas-confetti';
import { CHESS_PUZZLES, getPuzzleTitle, getPuzzleTheme, getPuzzleDescription, getPuzzleHint, getPuzzleDifficulty } from '../config/puzzles';
import { BoardTheme, Puzzle } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { sounds } from '../engine/soundService';
import { storage } from '../services/storageService';
import { useLanguage } from '../context/LanguageContext';
import { HelpCircle, Eye, RotateCcw, ArrowRight, Flame, Target, CheckCircle2, Sparkles, AlertTriangle } from 'lucide-react';

interface PuzzleTrainerProps {
  theme: BoardTheme;
  onExit: () => void;
}

export const PuzzleTrainer: React.FC<PuzzleTrainerProps> = ({ theme, onExit }) => {
  const { language, t } = useLanguage();
  const [puzzleIndex, setPuzzleIndex] = useState<number>(0);
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [solutionStep, setSolutionStep] = useState<number>(0);
  const [solved, setSolved] = useState<boolean>(false);
  const [failed, setFailed] = useState<boolean>(false);
  const [greatMove, setGreatMove] = useState<boolean>(false);
  const [streak, setStreak] = useState<number>(() => storage.getProfile().tacticsStreak);
  const [userRating, setUserRating] = useState<number>(() => storage.getProfile().tacticsRating);
  const [customShapes, setCustomShapes] = useState<DrawShape[]>([]);
  const [feedback, setFeedback] = useState<string>('');
  const [resetKey, setResetKey] = useState<number>(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const currentPuzzle: Puzzle = CHESS_PUZZLES[puzzleIndex % CHESS_PUZZLES.length];

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Initialize current puzzle
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const c = new Chess(currentPuzzle.fen);
    setChess(c);
    setSolutionStep(0);
    setSolved(false);
    setFailed(false);
    setGreatMove(false);
    setCustomShapes([]);
    setFeedback(getPuzzleDescription(currentPuzzle, language));
    setResetKey((prev) => prev + 1);
  }, [puzzleIndex, language]);

  // Handle user's move
  const handleUserMove = (orig: string, dest: string, promotion?: string) => {
    if (solved) return;

    const moveUci = `${orig}${dest}${promotion || ''}`;
    const expectedMoveUci = currentPuzzle.solutionUci[solutionStep];

    const testChess = new Chess(chess.fen());
    const moveResult = testChess.move({ from: orig, to: dest, promotion });

    if (!moveResult) return; // Illegal move

    if (moveUci === expectedMoveUci) {
      // User made the correct move!
      sounds.playCapture();
      setChess(testChess);
      setFailed(false);

      const nextStep = solutionStep + 1;

      // Check if puzzle is fully completed
      if (nextStep >= currentPuzzle.solutionUci.length) {
        sounds.playVictory();
        setGreatMove(false);
        setSolved(true);
        const res = storage.recordTacticsResult(currentPuzzle.id, currentPuzzle.rating, true);
        setStreak(res.newStreak);
        setUserRating(res.newRating);
        const hintText = getPuzzleHint(currentPuzzle, language);
        setFeedback(
          t('puzzleSolvedToast', { delta: res.ratingDelta, hint: hintText })
        );

        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.6 },
          });
        } catch {}
      } else {
        // Multi-step puzzle: correct move played!
        setGreatMove(true);
        setSolutionStep(nextStep);
        const opponentMoveUci = currentPuzzle.solutionUci[nextStep];

        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          const oppChess = new Chess(testChess.fen());
          const from = opponentMoveUci.substring(0, 2);
          const to = opponentMoveUci.substring(2, 4);
          const oppProm = opponentMoveUci.length > 4 ? opponentMoveUci[4] : undefined;
          oppChess.move({ from, to, promotion: oppProm });
          sounds.playMove();
          setChess(oppChess);
          setSolutionStep(nextStep + 1);
          setFeedback(t('puzzleGreatMove'));
        }, 400);
      }
    } else {
      // Wrong move: record and temporarily update chess so the piece moves visually
      setChess(testChess);
      sounds.playBlunderAlert();
      setFailed(true);
      setGreatMove(false);
      const res = storage.recordTacticsResult(currentPuzzle.id, currentPuzzle.rating, false);
      setStreak(res.newStreak);
      setUserRating(res.newRating);
      setFeedback(t('puzzleWrongMove'));
      // Revert after brief moment and bump resetKey to force Chessground redraw
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setChess(new Chess(currentPuzzle.fen));
        setSolutionStep(0);
        setResetKey((prev) => prev + 1);
      }, 700);
    }
  };

  const handleShowHint = () => {
    setGreatMove(false);
    const nextUci = currentPuzzle.solutionUci[solutionStep];
    if (nextUci) {
      const from = nextUci.substring(0, 2);
      setCustomShapes([{ orig: from as any, brush: 'yellow' }]);
      setFeedback(t('puzzlePieceHint', { square: from.toUpperCase() }));
    }
  };

  const handleShowSolution = () => {
    setGreatMove(false);
    const nextUci = currentPuzzle.solutionUci[solutionStep];
    if (nextUci) {
      const from = nextUci.substring(0, 2);
      const to = nextUci.substring(2, 4);
      setCustomShapes([{ orig: from as any, dest: to as any, brush: 'green' }]);
      setFeedback(t('puzzleSolutionMove', { from, to }));
    }
  };

  const handleNextPuzzle = () => {
    setGreatMove(false);
    setPuzzleIndex((prev) => (prev + 1) % CHESS_PUZZLES.length);
  };

  const handleResetPuzzle = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setChess(new Chess(currentPuzzle.fen));
    setSolutionStep(0);
    setSolved(false);
    setFailed(false);
    setGreatMove(false);
    setCustomShapes([]);
    setFeedback(getPuzzleDescription(currentPuzzle, language));
    setResetKey((prev) => prev + 1);
  };

  const puzzleTitle = getPuzzleTitle(currentPuzzle, language);
  const puzzleTheme = getPuzzleTheme(currentPuzzle, language);

  return (
    <div className="w-full max-w-5xl mx-auto p-1.5 sm:p-4 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
      {/* Center Column: Chessboard */}
      <div className="flex flex-col items-center justify-center space-y-3 bg-slate-900/60 border border-slate-800 p-2.5 sm:p-4 rounded-2xl shadow-xl min-w-0">
        {/* Header bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs px-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="font-extrabold text-white text-sm sm:text-base flex items-center gap-1.5 min-w-0">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="break-words">{puzzleTitle}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              {puzzleTheme}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-slate-300 text-[11px]">
            <span className="flex items-center gap-1 text-amber-400 whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              {t('streak')}: {streak}
            </span>
            <span className="px-2 py-0.5 bg-slate-800 rounded text-slate-200 whitespace-nowrap">
              {t('tacticalRating')}: {userRating}
            </span>
          </div>
        </div>

        {/* Board Component */}
        <div className="flex items-center justify-center w-full max-w-[480px] overflow-hidden">
          <ChessBoard
            chess={chess}
            orientation={currentPuzzle.playerColor}
            playerColor={currentPuzzle.playerColor}
            isBotThinking={false}
            onUserMove={handleUserMove}
            customShapes={customShapes}
            theme={theme}
            resetKey={resetKey}
          />
        </div>

        {/* Turn Indicator */}
        <div className="w-full max-w-[480px] bg-slate-850 border border-slate-750 px-3 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <span className="text-slate-300">
            {t('puzzleYourTurnSide', { color: currentPuzzle.playerColor === 'white' ? t('pieceColorWhite') : t('pieceColorBlack') })}
          </span>
          <span className="font-mono text-amber-400">
            {t('puzzleDifficulty')} 
            {getPuzzleDifficulty(currentPuzzle, language)}{' '}
            ({currentPuzzle.rating})
          </span>
        </div>
      </div>

      {/* Right Column: Instructions, Hint & Controls */}
      <div className="space-y-3 bg-slate-900/60 border border-slate-800 p-4 rounded-2xl shadow-xl text-xs">
        {/* Feedback / Instructions Box */}
        <div
          className={`p-3.5 rounded-xl border leading-relaxed transition-all duration-300 ${
            solved
              ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200 shadow-lg shadow-emerald-500/10'
              : greatMove
              ? 'bg-cyan-950/85 border-cyan-400 text-cyan-100 shadow-lg shadow-cyan-500/25 ring-1 ring-cyan-400/30'
              : failed
              ? 'bg-rose-950/80 border-rose-500/80 text-rose-200 shadow-lg shadow-rose-500/10'
              : 'bg-slate-850 border-slate-750 text-slate-200'
          }`}
        >
          <div className="font-semibold text-xs mb-1 flex items-center gap-1.5">
            {solved ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : greatMove ? (
              <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
            ) : failed ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            ) : (
              <HelpCircle className="w-4 h-4 text-amber-400" />
            )}
            <span>
              {solved
                ? t('puzzleSolved')
                : greatMove
                ? `!! ${t('shortBrilliant')}`
                : failed
                ? t('shortBlunder')
                : t('puzzleGoal')}
            </span>
          </div>
          <p className="text-[12px]">{feedback}</p>
        </div>

        {/* Controls */}
        <div className="space-y-2 pt-2">
          {solved ? (
            <button
              onClick={handleNextPuzzle}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2"
            >
              <span>{t('puzzleNextBtn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleShowHint}
                className="py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-400 font-semibold rounded-xl transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{t('puzzleHintBtn')}</span>
              </button>

              <button
                onClick={handleShowSolution}
                className="py-2.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 font-semibold rounded-xl transition flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('puzzleSolutionBtn')}</span>
              </button>

              <button
                onClick={handleResetPuzzle}
                className="py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('puzzleRetryBtn')}</span>
              </button>

              <button
                onClick={handleNextPuzzle}
                className="py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl transition flex items-center justify-center gap-1.5"
              >
                <span>{t('puzzleSkipBtn')}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="border-t border-slate-800 pt-3">
            <button
              onClick={onExit}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition font-medium"
            >
              {t('returnToBotGame')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
