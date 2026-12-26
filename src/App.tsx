import { Capacitor } from '@capacitor/core';
import { Settings, Ellipsis, Crown, ChevronRight } from 'lucide-react';
import { MobileMenu, menuText, type Panel } from './components/MobileMenu';
import './mobile.css';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Chess, Square } from 'chess.js';
import { DrawShape } from 'chessground/draw';
import { CHESS_LEVELS, getLevelName, getLevelRank, getLevelDescription } from './config/levels';
import { identifyOpening, OpeningInfo } from './config/openings';
import { LevelConfig, Color, ColorChoice, MoveClassification, MoveRecord, BoardTheme, EngineEvaluation, GameReport, PlayerProfile } from './types/chess';
import { engine } from './engine/engineController';
import { sounds } from './engine/soundService';
import { analyzeThreatsAndHints } from './engine/coachHeuristics';
import { analyzeGame, isBookMove, classifyMoveQuality } from './engine/postGameAnalysis';
import { storage } from './services/storageService';
import { useLanguage } from './context/LanguageContext';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { LevelSelector } from './components/LevelSelector';
import { CoachCard } from './components/CoachCard';
import { MoveHistory } from './components/MoveHistory';
import { GameControls } from './components/GameControls';
import { GameOverModal } from './components/GameOverModal';
import { PostGameModal } from './components/PostGameModal';
import { MistakeDrill } from './components/MistakeDrill';
import { PuzzleTrainer } from './components/PuzzleTrainer';
import { ProfileModal } from './components/ProfileModal';
import { LanguageModal } from './components/LanguageModal';
import { NewGameModal } from './components/NewGameModal';
import { BeginnerGuideModal } from './components/BeginnerGuideModal';
import { BookOpen, Target, BarChart2, Swords, RotateCcw, Undo2, RefreshCw, Flag, Dices, HelpCircle } from 'lucide-react';

const nativeAndroid = Capacitor.getPlatform() === 'android';
const browser = Capacitor.getPlatform() === 'web' && !navigator.userAgent.includes('Electron/');
// Match the lg breakpoint where the desktop sidebars become visible.
const isMobileLayout = () => nativeAndroid || (browser && window.innerWidth < 1024);
const preferenceKey = (name: string) => (nativeAndroid ? 'android.' : 'mobile.') + name;
const BEGINNER_GUIDE_SEEN_KEY = 'chess_coach_beginner_guide_seen_v1';

const computeBoardSize = (): number => {
  if (typeof window === 'undefined') return 360;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (isMobileLayout()) {
    if (w >= 600 && h <= 520) return Math.floor(Math.min(w / 2 - 64, Math.max(180, h - 96)));
    return Math.floor(Math.min(w - 56, Math.max(240, h - 235), 560));
  }
  if (w < 1024) {
    const verticalBudget = Math.max(220, h - 290);
    const horizontalBudget = Math.max(220, w - 56);
    return Math.floor(Math.min(verticalBudget, horizontalBudget, 420));
  }
  const sidebarReserve = w >= 1280 ? 608 : 568;
  const centerAvail = Math.min(w, 1280) - sidebarReserve;
  return Math.floor(Math.max(280, Math.min(480, h - 250, centerAvail - 36)));
};

// Helper to normalize centipawns and mate evaluations
const normalizeScore = (scoreCp?: number | null, scoreMate?: number | null): number => {
  if (typeof scoreMate === 'number') {
    return scoreMate > 0 ? 10000 - scoreMate * 100 : -10000 - scoreMate * 100;
  }
  return scoreCp ?? 0;
};

export const App: React.FC = () => {
  const { language, t, isLanguageModalOpen, setIsLanguageModalOpen, isRtl } = useLanguage();

  const [mobile, setMobile] = useState(isMobileLayout);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [scale, setScale] = useState(() => {
    const saved = Number(localStorage.getItem(preferenceKey('scale')));
    return saved === 115 || saved === 130 ? saved : 100;
  });
  const [hints, setHints] = useState(() => localStorage.getItem(preferenceKey('hints')) !== 'false');
  const [more, settings] = menuText[language];

  // Navigation & Mode
  const [appMode, setAppMode] = useState<'play' | 'puzzles'>('play');

  // Stage 3: Profile & Persistence
  const [profile, setProfile] = useState<PlayerProfile>(() => storage.getProfile());
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isBeginnerGuideOpen, setIsBeginnerGuideOpen] = useState<boolean>(false);
  const [lastGameResultInfo, setLastGameResultInfo] = useState<{
    eloDelta: number;
    newElo: number;
    unlockedLevelName?: string;
  } | null>(null);

  // Automatically open Beginner Guide once on fresh install right after language selection completes
  useEffect(() => {
    if (!isLanguageModalOpen) {
      try {
        if (!localStorage.getItem(BEGINNER_GUIDE_SEEN_KEY)) {
          setIsBeginnerGuideOpen(true);
        }
      } catch {
        // ignore
      }
    }
  }, [isLanguageModalOpen]);

  const handleCloseBeginnerGuide = useCallback(() => {
    try {
      localStorage.setItem(BEGINNER_GUIDE_SEEN_KEY, 'true');
    } catch {
      // ignore
    }
    setIsBeginnerGuideOpen(false);
  }, []);

  // Stage 2: Post-Game Review & Mistake Drill
  const [gameReport, setGameReport] = useState<GameReport | null>(null);
  const [isAnalyzingGame, setIsAnalyzingGame] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [isPostGameModalOpen, setIsPostGameModalOpen] = useState<boolean>(false);
  const [isMistakeDrillOpen, setIsMistakeDrillOpen] = useState<boolean>(false);
  const [isNewGameModalOpen, setIsNewGameModalOpen] = useState<boolean>(false);

  // Game instance & stable ref
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const chessRef = useRef(chess);
  chessRef.current = chess;

  // Dynamic square sizing: guarantees exactly 1:1 aspect ratio on mobile & desktop without overflowing
  const [boardSize, setBoardSize] = useState<number>(() => computeBoardSize());

  useEffect(() => {
    const handleResize = () => {
      const nextMobile = isMobileLayout();
      setMobile(nextMobile);
      if (!nextMobile) setPanel(null);
      const newSize = computeBoardSize();
      setBoardSize((prev) => (Math.abs(prev - newSize) > 2 ? newSize : prev));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [level, setLevel] = useState<LevelConfig>(CHESS_LEVELS[0]);
  const [playerColor, setPlayerColor] = useState<Color>('white');
  const [boardOrientation, setBoardOrientation] = useState<Color>('white');
  const [mobileTheme, setMobileTheme] = useState<BoardTheme>(() => {
    const saved = localStorage.getItem(preferenceKey('theme'));
    return saved === 'wood' || saved === 'blue' || saved === 'graphite' ? saved : 'green';
  });
  const [desktopTheme, setDesktopTheme] = useState<BoardTheme>('green');
  const [mobileSound, setMobileSound] = useState(() => localStorage.getItem(preferenceKey('sound')) !== 'false');
  const [desktopSound, setDesktopSound] = useState(true);
  const theme = mobile ? mobileTheme : desktopTheme;
  const setTheme = mobile ? setMobileTheme : setDesktopTheme;
  const soundEnabled = mobile ? mobileSound : desktopSound;
  const setSoundEnabled = mobile ? setMobileSound : setDesktopSound;
  useEffect(() => {
    sounds.enabled = soundEnabled;
    if (!mobile) return;
    localStorage.setItem(preferenceKey('sound'), String(soundEnabled));
    localStorage.setItem(preferenceKey('theme'), theme);
    localStorage.setItem(preferenceKey('scale'), String(scale));
    localStorage.setItem(preferenceKey('hints'), String(hints));
  }, [mobile, scale, theme, hints, soundEnabled]);

  // Moves & Eval
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([]);
  const [evaluation, setEvaluationState] = useState<EngineEvaluation | null>(null);
  const evaluationRef = useRef<EngineEvaluation | null>(null);
  const setEvaluation = useCallback((evalData: EngineEvaluation | null) => {
    evaluationRef.current = evalData;
    setEvaluationState(evalData);
  }, []);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  // Coach & Learning
  const [takebacksRemaining, setTakebacksRemaining] = useState<number>(CHESS_LEVELS[0].takebacksAllowed);
  const [threatRadarActive, setThreatRadarActive] = useState<boolean>(false);
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const hintStageRef = useRef<0 | 1 | 2>(0);
  const [cachedHintMove, setCachedHintMove] = useState<string | null>(null);
  const cachedHintMoveRef = useRef<string | null>(null);

  const updateHintStage = useCallback((stage: 0 | 1 | 2) => {
    hintStageRef.current = stage;
    setHintStage(stage);
    if (stage === 0) {
      cachedHintMoveRef.current = null;
      setCachedHintMove(null);
    }
  }, []);
  const [coachMessage, setCoachMessage] = useState<string>(() => t('coachWelcome'));
  const [blunderWarning, setBlunderWarning] = useState<string | null>(null);
  const [customShapes, setCustomShapes] = useState<DrawShape[]>([]);

  // Opening classifier
  const [openingInfo, setOpeningInfo] = useState<OpeningInfo | null>(null);

  // Game over state
  const [gameOver, setGameOver] = useState<{
    isOpen: boolean;
    result: 'win' | 'loss' | 'draw';
    reason: string;
  } | null>(null);

  // Update coach welcome on language change if no moves made yet
  useEffect(() => {
    if (moveHistory.length === 0) {
      setCoachMessage(t('coachWelcome'));
    }
  }, [language, t, moveHistory.length]);

  // Determine game phase
  const getGamePhase = (): 'opening' | 'middlegame' | 'endgame' => {
    const moveCount = Math.floor(moveHistory.length / 2);
    if (moveCount < 10) return 'opening';
    const fen = chessRef.current.fen().split(' ')[0];
    const pieces = fen.replace(/[^qrbnpQRBNP]/g, '').length;
    if (pieces <= 10) return 'endgame';
    return 'middlegame';
  };

  // Re-calculate custom shapes on the board (threat radar, hint arrows)
  const updateBoardShapes = useCallback(
    (stage: 0 | 1 | 2, radar: boolean, bestMove?: string) => {
      const shapes: DrawShape[] = [];
      const currentChess = chessRef.current;

      if (radar) {
        const analysis = analyzeThreatsAndHints(currentChess, playerColor, bestMove, language);
        analysis.threatenedSquares.forEach((sq) => {
          shapes.push({ orig: sq as any, brush: 'red' });
        });
        analysis.hangingPieces.forEach((sq) => {
          shapes.push({ orig: sq as any, brush: 'yellow' });
        });
      }

      if (bestMove && bestMove.length >= 4) {
        const from = bestMove.substring(0, 2);
        const to = bestMove.substring(2, 4);

        // Strict validation: move must belong to player and be legal in currentChess
        const playerChessColor = playerColor === 'white' ? 'w' : 'b';
        const isPlayerTurn = currentChess.turn() === playerChessColor;
        const isLegal =
          isPlayerTurn &&
          currentChess.moves({ verbose: true }).some(
            (m) => m.from === from && m.to === to
          );

        if (isLegal) {
          if (stage === 1) {
            shapes.push({ orig: from as any, brush: 'green' });
          } else if (stage === 2) {
            shapes.push({ orig: from as any, dest: to as any, brush: 'green' });
          }
        }
      }

      setCustomShapes(shapes);
    },
    [playerColor]
  );

  // Check Game Over conditions
  const checkGameStatus = (currentChess: Chess): boolean => {
    if (currentChess.isGameOver()) {
      let result: 'win' | 'loss' | 'draw' = 'draw';
      let reason = t('draw');

      if (currentChess.isCheckmate()) {
        const winner = currentChess.turn() === 'w' ? 'black' : 'white';
        result = winner === playerColor ? 'win' : 'loss';
        reason = result === 'win' ? t('reasonCheckmateWin') : t('reasonCheckmateLoss');
      } else if (currentChess.isDraw()) {
        if (currentChess.isStalemate()) reason = t('reasonStalemate');
        else if (currentChess.isThreefoldRepetition()) reason = t('reasonDrawRepetition');
        else if (currentChess.isInsufficientMaterial()) reason = t('reasonDrawMaterial');
        else reason = t('reasonDraw50Moves');
      }

      // Record completed game in storage
      const record = storage.recordCompletedGame({
        levelId: level.id,
        botName: getLevelName(level, language),
        botElo: level.elo,
        botAvatar: level.avatar,
        playerColor,
        result,
        reason,
        playerAccuracy: 0,
        botAccuracy: 0,
        movesCount: moveHistory.length,
        openingName: openingInfo?.name,
        moves: moveHistory,
      });

      setProfile(record.updatedProfile);

      const unlockedLvl = record.newLevelUnlocked
        ? CHESS_LEVELS.find((l) => l.id === record.newLevelUnlocked)
        : undefined;

      const botDisplayName = unlockedLvl ? getLevelName(unlockedLvl, language) : '';

      setLastGameResultInfo({
        eloDelta: record.eloDelta,
        newElo: record.updatedProfile.elo,
        unlockedLevelName: unlockedLvl
          ? `${unlockedLvl.id}. ${botDisplayName} (${unlockedLvl.elo} ${t('elo')})`
          : undefined,
      });

      setGameOver({ isOpen: true, result, reason });
      return true;
    }
    return false;
  };

  // Trigger Bot Move
  const triggerBotMove = useCallback((chessSnapshot: Chess, opponent = level, side = playerColor) => {
    setIsBotThinking(true);
    const artificialDelay = 450 + Math.random() * 350;

    setTimeout(() => {
      const evalBeforeBot = evaluationRef.current;

      engine.evaluateAndPlay(
        chessSnapshot.fen(),
        opponent,
        (bestMoveUci) => {
          let uciToPlay = bestMoveUci;

          // Safe fallback for bot: if engine returned empty or (none), pick a legal move
          if (!uciToPlay || uciToPlay === '(none)') {
            const currentSnapshot = chessRef.current;
            const legalMoves = currentSnapshot.moves({ verbose: true });
            if (legalMoves.length === 0) {
              setIsBotThinking(false);
              return;
            }
            // In starting position, prefer e2e4 or d2d4
            const e2e4 = legalMoves.find((m) => m.from === 'e2' && m.to === 'e4');
            const d2d4 = legalMoves.find((m) => m.from === 'd2' && m.to === 'd4');
            const fallback = e2e4 || d2d4 || legalMoves[Math.floor(Math.random() * legalMoves.length)];
            uciToPlay = `${fallback.from}${fallback.to}${fallback.promotion || ''}`;
          }

          const from = uciToPlay.substring(0, 2);
          const to = uciToPlay.substring(2, 4);
          const promotion = uciToPlay.length > 4 ? uciToPlay[4] : undefined;

          try {
            const currentChess = chessRef.current;
            const nextChess = new Chess(currentChess.fen());
            const moveResult = nextChess.move({ from, to, promotion });

            if (moveResult) {
              chessRef.current = nextChess;
              setChess(nextChess);

              if (moveResult.captured) sounds.playCapture();
              else sounds.playMove();
              if (nextChess.inCheck()) sounds.playCheck();

              const botColor: Color = moveResult.color === 'w' ? 'white' : 'black';
              const botPlayedBest = !!evalBeforeBot?.bestMove && (
                uciToPlay === evalBeforeBot.bestMove ||
                `${from}${to}` === evalBeforeBot.bestMove.substring(0, 4)
              );

              const newRecord: MoveRecord = {
                san: moveResult.san,
                from: moveResult.from,
                to: moveResult.to,
                color: botColor,
                fen: nextChess.fen(),
                annotation: botPlayedBest ? '!' : undefined,
                evalScore: evalBeforeBot?.scoreCp ?? null,
              };

              setMoveHistory((prev) => {
                const inBook = isBookMove(prev.length, moveResult.san, [...prev, newRecord]);
                if (inBook) {
                  newRecord.annotation = 'book';
                }
                return [...prev, newRecord];
              });

              const isOver = checkGameStatus(nextChess);
              if (!isOver) {
                const threats = analyzeThreatsAndHints(nextChess, side, undefined, language);
                setCoachMessage(threats.nudgeMessage);
                updateHintStage(0);
                setBlunderWarning(null);
                updateBoardShapes(0, threatRadarActive);

                engine.evaluatePositionOnly(nextChess.fen(), 10, (evalData) => {
                  setEvaluation(evalData);

                  // Classify bot move quality based on evaluation
                  const isBotWhite = botColor === 'white';
                  const beforeAdvantage = isBotWhite
                    ? normalizeScore(evalBeforeBot?.scoreCp, evalBeforeBot?.scoreMate)
                    : -normalizeScore(evalBeforeBot?.scoreCp, evalBeforeBot?.scoreMate);
                  const afterAdvantage = isBotWhite
                    ? normalizeScore(evalData.scoreCp, evalData.scoreMate)
                    : -normalizeScore(evalData.scoreCp, evalData.scoreMate);
                  const loss = Math.max(0, beforeAdvantage - afterAdvantage);

                  setMoveHistory((prev) => {
                    const lastIdx = prev.length - 1;
                    if (lastIdx < 0) return prev;
                    const inBook = isBookMove(lastIdx, moveResult.san, prev);
                    const botQuality = classifyMoveQuality(
                      loss,
                      inBook,
                      botPlayedBest,
                      normalizeScore(evalData.scoreCp, evalData.scoreMate),
                      botColor,
                      moveResult.san
                    );
                    return prev.map((rec, i) =>
                      i === lastIdx ? { ...rec, annotation: botQuality, evalScore: evalData.scoreCp } : rec
                    );
                  });

                  if (evalData.bestMove) {
                    const playerChessColor = side === 'white' ? 'w' : 'b';
                    const isLegal =
                      nextChess.turn() === playerChessColor &&
                      nextChess.moves({ verbose: true }).some(
                        (m) =>
                          m.from === evalData.bestMove?.substring(0, 2) &&
                          m.to === evalData.bestMove?.substring(2, 4)
                      );
                    if (isLegal) {
                      setCachedHintMove(evalData.bestMove);
                      cachedHintMoveRef.current = evalData.bestMove;
                    }
                  }
                });
              }
            }
          } catch (err) {
            console.error('Error executing bot move:', err);
          } finally {
            setIsBotThinking(false);
          }
        },
        (evalData) => {
          setEvaluation(evalData);
        }
      );
    }, artificialDelay);
  }, [level, playerColor, threatRadarActive, updateBoardShapes, language, setEvaluation]);

  // User Move Handler (never uses stale closures)
  const handleUserMove = useCallback((orig: string, dest: string, promotion: string = 'q') => {
    if (isBotThinking) return;
    const currentChess = chessRef.current;
    if (currentChess.isGameOver()) return;

    try {
      const nextChess = new Chess(currentChess.fen());
      const moveResult = nextChess.move({ from: orig, to: dest, promotion });

      if (moveResult) {
        chessRef.current = nextChess;
        setChess(nextChess);

        if (moveResult.captured) sounds.playCapture();
        else sounds.playMove();
        if (nextChess.inCheck()) sounds.playCheck();

        const isWhite = playerColor === 'white';
        const inBook = isBookMove(moveHistory.length, moveResult.san, [...moveHistory, { san: moveResult.san } as MoveRecord]);
        const playedUci = `${orig}${dest}${promotion !== 'q' ? promotion : ''}`;
        const isBest = !!evaluation?.bestMove && (
          playedUci === evaluation.bestMove ||
          `${orig}${dest}` === evaluation.bestMove.substring(0, 4)
        );

        const initialAnnotation: MoveClassification | undefined = inBook ? 'book' : isBest ? '!' : undefined;

        const newRecord: MoveRecord = {
          san: moveResult.san,
          from: moveResult.from,
          to: moveResult.to,
          color: moveResult.color === 'w' ? 'white' : 'black',
          fen: nextChess.fen(),
          annotation: initialAnnotation,
          evalScore: evaluation?.scoreCp ?? null,
        };
        const updatedHistory = [...moveHistory, newRecord];
        const userMoveIndex = updatedHistory.length - 1;
        setMoveHistory(updatedHistory);

        // Opening detection
        const detectedOpening = identifyOpening(updatedHistory.map((m) => m.san));
        if (detectedOpening) {
          setOpeningInfo(detectedOpening);
        }

        updateHintStage(0);
        updateBoardShapes(0, threatRadarActive);

        const beforeAdvantage = isWhite
          ? normalizeScore(evaluation?.scoreCp, evaluation?.scoreMate)
          : -normalizeScore(evaluation?.scoreCp, evaluation?.scoreMate);

        const isOver = checkGameStatus(nextChess);

        // Fast evaluation (depth 6) to classify user's move quality and handle Blunder Shield
        const testFen = nextChess.fen();
        setIsBotThinking(true);

        engine.evaluatePositionOnly(testFen, 6, (fastEval) => {
          setIsBotThinking(false);
          const afterAdvantage = isWhite
            ? normalizeScore(fastEval.scoreCp, fastEval.scoreMate)
            : -normalizeScore(fastEval.scoreCp, fastEval.scoreMate);
          const loss = Math.max(0, beforeAdvantage - afterAdvantage);

          const quality = classifyMoveQuality(
            loss,
            inBook,
            isBest,
            normalizeScore(fastEval.scoreCp, fastEval.scoreMate),
            playerColor,
            moveResult.san
          );

          setMoveHistory((prev) =>
            prev.map((rec, i) =>
              i === userMoveIndex
                ? { ...rec, annotation: quality, evalScore: fastEval.scoreCp }
                : rec
            )
          );

          if (isOver) {
            setBlunderWarning(null);
            return;
          }

          if (level.hasBlunderShield && beforeAdvantage >= -150 && loss >= 220) {
            sounds.playBlunderAlert();
            setBlunderWarning(t('blunderAlert'));
            // Delay bot response so player notices blunder alert and can take back
            setTimeout(() => {
              triggerBotMove(nextChess);
            }, 1400);
          } else {
            setBlunderWarning(null);
            triggerBotMove(nextChess);
          }
        });
      }
    } catch (err) {
      console.warn('Illegal move attempted:', err);
    }
  }, [evaluation, isBotThinking, level, moveHistory, playerColor, threatRadarActive, triggerBotMove, updateBoardShapes, t, language]);

  // Two-Stage Hint Requests with Unified Move Caching
  const handleRequestNudge = () => {
    if (hintStage >= 1 || isBotThinking) return;
    updateHintStage(1);

    const currentChess = chessRef.current;
    const playerChessColor = playerColor === 'white' ? 'w' : 'b';

    // If move is already cached, check if legal and apply nudge instantly
    if (cachedHintMoveRef.current) {
      const move = cachedHintMoveRef.current;
      const isLegal =
        currentChess.turn() === playerChessColor &&
        currentChess.moves({ verbose: true }).some(
          (m) => m.from === move.substring(0, 2) && m.to === move.substring(2, 4)
        );
      if (isLegal) {
        const threats = analyzeThreatsAndHints(currentChess, playerColor, move, language);
        setCoachMessage(threats.nudgeMessage);
        updateBoardShapes(1, threatRadarActive, move);
        return;
      } else {
        cachedHintMoveRef.current = null;
        setCachedHintMove(null);
      }
    }

    // Evaluate once at consistent depth (depth 10)
    engine.evaluatePositionOnly(currentChess.fen(), 10, (evalData) => {
      setEvaluation(evalData);
      const move = evalData.bestMove;
      const isLegal =
        move &&
        currentChess.turn() === playerChessColor &&
        currentChess.moves({ verbose: true }).some(
          (m) => m.from === move.substring(0, 2) && m.to === move.substring(2, 4)
        );

      if (isLegal && move) {
        setCachedHintMove(move);
        cachedHintMoveRef.current = move;

        // If user progressed to stage 2 while engine was calculating, reveal solution
        if (hintStageRef.current === 2) {
          const threats = analyzeThreatsAndHints(currentChess, playerColor, move, language);
          if (threats.solutionMove) {
            setCoachMessage(
              t('recommendedMove', {
                move: threats.solutionMove.san,
                from: threats.solutionMove.from,
                to: threats.solutionMove.to,
              })
            );
          }
          updateBoardShapes(2, threatRadarActive, move);
        } else {
          const threats = analyzeThreatsAndHints(currentChess, playerColor, move, language);
          setCoachMessage(threats.nudgeMessage);
          updateBoardShapes(1, threatRadarActive, move);
        }
      } else {
        const threats = analyzeThreatsAndHints(currentChess, playerColor, undefined, language);
        setCoachMessage(threats.nudgeMessage);
        updateBoardShapes(0, threatRadarActive);
      }
    });
  };

  const handleRequestSolution = () => {
    if (hintStage === 2 || isBotThinking) return;
    updateHintStage(2);

    const currentChess = chessRef.current;
    const playerChessColor = playerColor === 'white' ? 'w' : 'b';

    const applySolution = (bestMove: string) => {
      const threats = analyzeThreatsAndHints(currentChess, playerColor, bestMove, language);
      if (threats.solutionMove) {
        setCoachMessage(
          t('recommendedMove', {
            move: threats.solutionMove.san,
            from: threats.solutionMove.from,
            to: threats.solutionMove.to,
          })
        );
      }
      updateBoardShapes(2, threatRadarActive, bestMove);
    };

    // If already cached from Nudge (or previous calculation), verify legality and use instantly
    if (cachedHintMoveRef.current) {
      const move = cachedHintMoveRef.current;
      const isLegal =
        currentChess.turn() === playerChessColor &&
        currentChess.moves({ verbose: true }).some(
          (m) => m.from === move.substring(0, 2) && m.to === move.substring(2, 4)
        );
      if (isLegal) {
        applySolution(move);
        return;
      } else {
        cachedHintMoveRef.current = null;
        setCachedHintMove(null);
      }
    }

    // Otherwise (user clicked Solution directly), evaluate at depth 10, cache, and apply
    engine.evaluatePositionOnly(currentChess.fen(), 10, (evalData) => {
      setEvaluation(evalData);
      const move = evalData.bestMove;
      const isLegal =
        move &&
        currentChess.turn() === playerChessColor &&
        currentChess.moves({ verbose: true }).some(
          (m) => m.from === move.substring(0, 2) && m.to === move.substring(2, 4)
        );

      if (isLegal && move) {
        setCachedHintMove(move);
        cachedHintMoveRef.current = move;
        applySolution(move);
      } else {
        const threats = analyzeThreatsAndHints(currentChess, playerColor, undefined, language);
        setCoachMessage(threats.nudgeMessage);
        updateBoardShapes(0, threatRadarActive);
      }
    });
  };

  // Toggle Threat Radar
  const handleToggleThreatRadar = () => {
    const next = !threatRadarActive;
    setThreatRadarActive(next);
    updateBoardShapes(hintStage, next, cachedHintMoveRef.current || evaluation?.bestMove);
  };

  // Start New Game with explicit ColorChoice ('white' | 'black' | 'random')
  const startNewGameWithColor = (choice: ColorChoice, opponent = level) => {
    let resolvedColor: Color;
    if (choice === 'random') {
      resolvedColor = Math.random() < 0.5 ? 'white' : 'black';
    } else {
      resolvedColor = choice;
    }

    setPlayerColor(resolvedColor);
    setBoardOrientation(resolvedColor);

    engine.stop();
    const freshChess = new Chess();
    chessRef.current = freshChess;
    setChess(freshChess);
    setMoveHistory([]);
    setEvaluation(null);
    setIsBotThinking(false);
    setGameOver(null);
    updateHintStage(0);
    setBlunderWarning(null);
    setCustomShapes([]);
    setOpeningInfo(null);
    setTakebacksRemaining(opponent.takebacksAllowed);
    setGameReport(null);
    setIsPostGameModalOpen(false);
    setIsMistakeDrillOpen(false);
    setIsNewGameModalOpen(false);

    const botName = getLevelName(opponent, language);
    if (resolvedColor === 'black') {
      setCoachMessage(t('playingAsBlackAgainst', { bot: botName }));
      // Immediately trigger bot move as White
      triggerBotMove(freshChess, opponent, resolvedColor);
    } else {
      setCoachMessage(t('playingAsWhiteAgainst', { bot: botName }));
    }
  };

  // Quick reset with current color
  const handleQuickRestart = () => {
    startNewGameWithColor(playerColor);
  };

  // Open modal to choose side or start
  const handleNewGame = () => {
    setIsNewGameModalOpen(true);
  };

  // Trigger Post-Game Analysis
  const handleTriggerAnalysis = useCallback(async () => {
    if (moveHistory.length === 0) return;
    setIsPostGameModalOpen(true);
    setIsAnalyzingGame(true);
    setAnalysisProgress(0);

    try {
      const report = await analyzeGame(
        moveHistory,
        (pct) => {
          setAnalysisProgress(pct);
        },
        playerColor,
        language
      );
      setGameReport(report);

      // Sync deep analysis classifications back to moveHistory
      if (report && report.moves) {
        setMoveHistory((prev) =>
          prev.map((rec, idx) => {
            const analyzedMove = report.moves[idx];
            if (analyzedMove) {
              return {
                ...rec,
                annotation: analyzedMove.classification,
                evalScore: analyzedMove.evalAfterCp,
              };
            }
            return rec;
          })
        );
      }

      // Update recent game accuracy in storage
      const updated = storage.getProfile();
      if (updated.games.length > 0 && updated.games[0].levelId === level.id) {
        updated.games[0].playerAccuracy =
          playerColor === 'white' ? report.whiteAccuracy : report.blackAccuracy;
        updated.games[0].botAccuracy =
          playerColor === 'white' ? report.blackAccuracy : report.whiteAccuracy;
        storage.saveProfile(updated);
        setProfile({ ...updated });
      }
    } catch (err) {
      console.error('Failed to analyze game:', err);
    } finally {
      setIsAnalyzingGame(false);
    }
  }, [moveHistory, level.id, playerColor, language]);

  const handleOpenMistakeDrill = () => {
    setIsPostGameModalOpen(false);
    setIsMistakeDrillOpen(true);
  };

  // Level Selection
  const handleSelectLevel = (newLevel: LevelConfig) => {
    setLevel(newLevel);
    setTakebacksRemaining(newLevel.takebacksAllowed);
    updateHintStage(0);
    engine.setLevel(newLevel);
    const botName = getLevelName(newLevel, language);
    const botDesc = getLevelDescription(newLevel, language);
    setCoachMessage(
      t('levelSelectedDesc', { id: newLevel.id, bot: botName, elo: newLevel.elo, desc: botDesc })
    );
  };

  // Takeback (Undo)
  const handleTakeback = () => {
    if (isBotThinking || moveHistory.length === 0) return;
    if (takebacksRemaining === 0) return;

    engine.stop();

    const movesToRevert = moveHistory.length >= 2 ? 2 : 1;
    const newHistory = moveHistory.slice(0, moveHistory.length - movesToRevert);

    const freshChess = new Chess();
    for (const record of newHistory) {
      freshChess.move({ from: record.from, to: record.to });
    }

    chessRef.current = freshChess;
    setChess(freshChess);
    setMoveHistory(newHistory);
    updateHintStage(0);
    setBlunderWarning(null);
    setCustomShapes([]);
    setGameOver(null);

    if (takebacksRemaining > 0) {
      setTakebacksRemaining((prev) => prev - 1);
    }

    setCoachMessage(t('moveRetractedDesc'));
  };

  // Flip Board
  const handleFlipBoard = () => {
    setBoardOrientation((prev) => (prev === 'white' ? 'black' : 'white'));
  };

  // Resign Game
  const handleResign = () => {
    if (moveHistory.length === 0 || isBotThinking || gameOver) return;
    engine.stop();
    const result = 'loss';
    const reason = t('reasonResign');
    sounds.playDefeat();
    const record = storage.recordCompletedGame({
      levelId: level.id,
      botName: getLevelName(level, language),
      botElo: level.elo,
      botAvatar: level.avatar,
      playerColor,
      result,
      reason,
      playerAccuracy: 0,
      botAccuracy: 0,
      movesCount: moveHistory.length,
      openingName: openingInfo?.name,
      moves: moveHistory,
    });
    setProfile(record.updatedProfile);
    setLastGameResultInfo({
      eloDelta: record.eloDelta,
      newElo: record.updatedProfile.elo,
    });
    setGameOver({ isOpen: true, result, reason });
  };

  // Player Color Selection (from Color bar or GameControls)
  const handleSelectColor = (choice: ColorChoice) => {
    if (moveHistory.length > 0 && !chess.isGameOver()) {
      if (!window.confirm(t('startNewGameConfirm'))) {
        return;
      }
    }
    startNewGameWithColor(choice);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sounds.enabled = next;
  };

  const handleNextLevel = () => {
    if (level.id < 15) {
      const nextLvl = CHESS_LEVELS[level.id];
      handleSelectLevel(nextLvl);
      startNewGameWithColor(playerColor, nextLvl);
    }
  };

  const menu = isLanguageModalOpen ? 'language' : isNewGameModalOpen ? 'new' : panel;
  const closeMenu = () => {
    if (isLanguageModalOpen) setIsLanguageModalOpen(false);
    setIsNewGameModalOpen(false);
    setPanel(null);
  };
  const isPlayerTurn =
    (chess.turn() === 'w' && playerColor === 'white') ||
    (chess.turn() === 'b' && playerColor === 'black');

  const botName = getLevelName(level, language);
  const botRank = getLevelRank(level, language);

  return (
    <div 
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white overflow-x-hidden"
      data-mobile={mobile || undefined}
      style={mobile ? { '--ui': scale / 100 } as React.CSSProperties : undefined}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Compact Top Navbar */}
      {mobile ? <>
        <header className="mobile-top">
          <Crown className="text-emerald-300"/><strong dir="ltr">Chess Coach</strong>
          <button aria-label={settings} onClick={() => setPanel('settings')}><Settings/></button>
        </header>
        <nav className="mobile-nav">
          <button aria-pressed={appMode==='play'} onClick={() => {setAppMode('play'); window.scrollTo(0,0);}}><Swords/>{t('navPlay')}</button>
          <button aria-pressed={appMode==='puzzles'} onClick={() => {setAppMode('puzzles'); window.scrollTo(0,0);}}><Target/>{t('puzzles')}</button>
          <button disabled={!moveHistory.length || isAnalyzingGame} onClick={handleTriggerAnalysis}><BarChart2/>{t('navReview')}</button>
          <button onClick={() => setPanel('more')}><Ellipsis/>{more}</button>
        </nav>
        {menu && <MobileMenu key={menu} initial={menu} close={closeMenu} profile={profile}
          openProfile={() => {closeMenu(); setIsProfileOpen(true);}}
          openGuide={() => {closeMenu(); setIsBeginnerGuideOpen(true);}}
          level={level} busy={isBotThinking}
          start={(choice, opponent) => {
            if (isBotThinking) return;
            closeMenu();
            setAppMode('play');
            if (opponent.id !== level.id) handleSelectLevel(opponent);
            if (!opponent.hasHeatmap) setThreatRadarActive(false);
            startNewGameWithColor(choice, opponent);
            window.scrollTo(0,0);
          }}
          theme={theme} setTheme={setTheme} scale={scale} setScale={setScale}
          hints={hints} toggleHints={() => setHints(!hints)}
          sound={soundEnabled} toggleSound={handleToggleSound}
          radar={threatRadarActive} toggleRadar={handleToggleThreatRadar}
          flipped={boardOrientation !== playerColor} flip={handleFlipBoard}/>}
      </> : <header
        className="bg-slate-900/95 backdrop-blur border-b border-slate-800 sticky top-0 z-40 px-2 sm:px-4 py-2 shadow-sm"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
            <span className="text-base sm:text-xl shrink-0">♟️</span>
            <h1 className="font-extrabold text-[11px] sm:text-base bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent flex items-center gap-2 whitespace-nowrap">
              <span>Chess Coach</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full hidden xl:inline">
                {t('appSubtitle')}
              </span>
            </h1>
          </div>

          {/* Navigation Mode Switcher */}
          <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-800/80 p-0.5 sm:p-1 rounded-xl border border-slate-700 min-w-0 shrink">
            <button
              onClick={() => setAppMode('play')}
              className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                appMode === 'play'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{t('navPlay')}</span>
            </button>

            <button
              onClick={() => setAppMode('puzzles')}
              className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                appMode === 'puzzles'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Target className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="hidden md:inline">{t('navPuzzles')}</span>
              <span className="md:hidden">{t('puzzles')}</span>
            </button>

            {moveHistory.length > 0 && (
              <button
                onClick={handleTriggerAnalysis}
                className="flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold text-amber-300 hover:text-white hover:bg-slate-750 transition whitespace-nowrap shrink-0"
                title={t('reviewGameTitle')}
              >
                <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t('navReview')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Beginner Rules & Guide Button */}
            <button
              onClick={() => setIsBeginnerGuideOpen(true)}
              className="flex items-center gap-1 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-1 rounded-lg border border-emerald-500/40 text-[11px] sm:text-xs text-emerald-300 font-semibold transition shadow-sm whitespace-nowrap"
              title={t('guideTitle')}
              aria-label={t('navGuide')}
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{t('navGuide')}</span>
            </button>

            {/* Language Selector Pill */}
            <button
              onClick={() => setIsLanguageModalOpen(true)}
              className="flex items-center justify-center bg-slate-800 hover:bg-slate-750 px-2 py-1 rounded-lg border border-slate-700 hover:border-emerald-500/50 text-xs transition shadow-sm font-semibold whitespace-nowrap"
              title={t('chooseLanguage')}
            >
              <span className="font-mono text-[11px] sm:text-xs uppercase font-bold text-emerald-400 tracking-wider">
                {language.toUpperCase()}
              </span>
            </button>

            {/* Player Profile Button */}
            <button
              onClick={() => setIsProfileOpen(true)}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-750 px-2 py-1 rounded-lg border border-slate-700 hover:border-emerald-500/50 text-xs transition shadow-sm shrink-0"
              title={t('openProfileTitle')}
            >
              <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[11px] font-bold shrink-0">
                👤
              </div>
              <div className="text-left hidden xl:block">
                <div className="font-bold text-slate-200 text-[11px] leading-tight">
                  {profile.name === 'Игрок'
                    ? ({ ru: 'Игрок', uk: 'Гравець', he: 'שחקן', es: 'Jugador', de: 'Spieler', fr: 'Joueur', tr: 'Oyuncu', en: 'Player' }[language] || 'Player')
                    : profile.name}
                </div>
                <div className="text-[9px] text-emerald-400 font-mono">
                  {profile.elo} {t('elo')}
                </div>
              </div>
            </button>

            {/* Current Bot Info */}
            <div className="items-center gap-2 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700 text-xs hidden xl:flex shrink-0">
              <span className="text-base">{level.avatar}</span>
              <div className="text-left">
                <div className="font-bold text-slate-200 text-[11px] leading-tight">
                  {botName}
                </div>
                <div className="text-[9px] text-amber-400 font-mono">
                  {level.elo} {t('elo')} • {botRank}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>}

      {/* Main Responsive Grid Layout or Puzzle Trainer */}
      {appMode === 'puzzles' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto p-2 sm:p-4">
          <PuzzleTrainer theme={theme} onExit={() => setAppMode('play')} />
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto p-2 sm:p-4 grid grid-cols-1 lg:grid-cols-[250px_1fr_270px] xl:grid-cols-[270px_1fr_290px] gap-3 md:gap-4 items-start">
          {/* Left Column: Coach & Level Roadmap */}
          {!mobile && <section className="flex flex-col gap-3 order-2 lg:order-1 min-w-0">
            {/* Desktop-only Coach Card (on mobile, rendered directly below player card in center column) */}
            <div className="hidden lg:block">
              <CoachCard
                level={level}
                gamePhase={getGamePhase()}
                openingInfo={openingInfo}
                coachMessage={coachMessage}
                blunderWarning={blunderWarning}
                hintStage={hintStage}
                onRequestNudge={handleRequestNudge}
                onRequestSolution={handleRequestSolution}
                threatRadarActive={threatRadarActive}
                onToggleThreatRadar={handleToggleThreatRadar}
                isBotThinking={isBotThinking}
                isPlayerTurn={isPlayerTurn}
                takebacksRemaining={takebacksRemaining}
                onTakeback={handleTakeback}
                onOpenGuide={() => setIsBeginnerGuideOpen(true)}
              />
            </div>

            <LevelSelector
              currentLevel={level}
              onSelectLevel={handleSelectLevel}
              botProgress={profile.botProgress}
              disabled={isBotThinking}
            />
          </section>}

          {/* Center Column: Chessboard & Opponent/Player Cards */}
          <section className="play-area flex flex-col items-center justify-center gap-2 order-1 lg:order-2 w-full min-w-0">
            {mobile ? <button className="mobile-opponent" disabled={isBotThinking} onClick={() => setPanel('bots')}>
              <span className="text-2xl">{level.avatar}</span>
              <strong>{botName}</strong>
              <span>{isBotThinking ? t('botThinkingShort') : level.elo + ' ' + t('elo')}</span>
              <ChevronRight className="rtl:rotate-180"/>
            </button> : <div
              className="bg-slate-850 border border-slate-750 px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs shadow-sm mx-auto w-full min-w-0"
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-xl shrink-0">{level.avatar}</span>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-slate-100 text-[12px] flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{t('botPrefix')} {botName}</span>
                    {isBotThinking && (
                      <span className="text-[9px] px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded font-normal animate-pulse shrink-0 whitespace-nowrap">
                        {t('botThinkingShort')}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono truncate block">
                    {botRank} ({level.elo} {t('elo')})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 font-mono text-slate-400 text-[11px] shrink-0 whitespace-nowrap">
                <span>
                  {playerColor === 'white' ? t('pieceColorBlack') : t('pieceColorWhite')}
                </span>
                <span className="text-sm">{playerColor === 'white' ? '♚' : '♔'}</span>
              </div>
            </div>}

            {/* Board with Eval Bar Locked Together */}
            <div 
              className="board-row flex items-center justify-center gap-1.5 sm:gap-2 mx-auto w-full"
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              {/* Eval Bar strictly matching board height */}
              <div style={{ height: `${boardSize}px` }} className="flex-shrink-0 flex items-center justify-center">
                <EvalBar evaluation={evaluation} orientation={boardOrientation} />
              </div>

              {/* Interactive Square Board */}
              <ChessBoard
                chess={chess}
                orientation={boardOrientation}
                playerColor={playerColor}
                isBotThinking={isBotThinking}
                onUserMove={handleUserMove}
                customShapes={customShapes}
                theme={theme}
                boardSizePx={boardSize}
              />
            </div>

            {/* Player Card (Bottom) */}
            <div 
              className="bg-slate-850 border border-slate-750 px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs shadow-sm mx-auto w-full min-w-0"
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-6 h-6 shrink-0 rounded-full bg-emerald-600/30 border border-emerald-400/50 flex items-center justify-center font-bold text-emerald-400 text-xs">
                  👤
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-slate-100 text-[12px] truncate block">
                    {t('youPlayer')}
                  </span>
                  <span className="block text-[10px] text-emerald-400 font-mono truncate">
                    {isPlayerTurn && !isBotThinking
                      ? t('yourTurn')
                      : t('waitingOpponent')}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 font-mono text-slate-400 text-[11px] shrink-0 whitespace-nowrap">
                <span>
                  {playerColor === 'white' ? t('pieceColorWhite') : t('pieceColorBlack')}
                </span>
                <span className="text-sm">{playerColor === 'white' ? '♔' : '♚'}</span>
              </div>
            </div>

            {mobile && <button className="mobile-primary" style={{maxWidth: boardSize + 36}}
              onClick={handleNewGame} disabled={isBotThinking}>{t('newGame')}</button>}

            {/* Mobile Coach Card */}
            <div 
              className={mobile ? (hints ? "mobile-coach mx-auto w-full" : "hidden") : "lg:hidden mx-auto w-full"}
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              <CoachCard
                level={level}
                gamePhase={getGamePhase()}
                openingInfo={openingInfo}
                coachMessage={coachMessage}
                blunderWarning={blunderWarning}
                hintStage={hintStage}
                onRequestNudge={handleRequestNudge}
                onRequestSolution={handleRequestSolution}
                threatRadarActive={threatRadarActive}
                onToggleThreatRadar={handleToggleThreatRadar}
                isBotThinking={isBotThinking}
                isPlayerTurn={isPlayerTurn}
                takebacksRemaining={takebacksRemaining}
                onTakeback={handleTakeback}
                onOpenGuide={() => setIsBeginnerGuideOpen(true)}
                compact={true}
              />
            </div>

            {/* Quick In-Game Action Bar directly below the board */}
            <div 
              className="quick-actions grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 mx-auto w-full"
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              {!mobile && <button
                onClick={handleNewGame}
                disabled={isBotThinking}
                className="py-1.5 px-2 bg-slate-800 hover:bg-slate-750 active:bg-slate-900 disabled:opacity-40 text-slate-200 hover:text-white rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition shadow-sm min-w-0"
                title={t('newGame')}
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{t('newGame')}</span>
              </button>}

              <button
                onClick={handleTakeback}
                disabled={takebacksRemaining === 0 || moveHistory.length === 0 || isBotThinking}
                className="py-1.5 px-2 bg-slate-800 hover:bg-slate-750 active:bg-slate-900 disabled:opacity-40 text-slate-200 hover:text-white rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition shadow-sm min-w-0"
                title={t('takeback')}
              >
                <Undo2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{t('takeback')}</span>
              </button>

              <button
                onClick={handleFlipBoard}
                className="py-1.5 px-2 bg-slate-800 hover:bg-slate-750 active:bg-slate-900 text-slate-200 hover:text-white rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition shadow-sm min-w-0"
                title={t('flipBoard')}
              >
                <RefreshCw className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">{t('flip')}</span>
              </button>

              <button
                onClick={handleResign}
                disabled={moveHistory.length === 0 || isBotThinking}
                className="py-1.5 px-2 bg-slate-800 hover:bg-rose-950/40 active:bg-slate-900 disabled:opacity-40 text-slate-300 hover:text-rose-300 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 border border-slate-700 hover:border-rose-500/40 transition shadow-sm min-w-0"
                title={t('resign')}
              >
                <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="truncate">{t('resign')}</span>
              </button>
            </div>

            {!mobile && <div
              className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-xl px-2.5 py-1.5 mx-auto text-xs shadow-sm w-full"
              style={{ maxWidth: `${boardSize + 36}px` }}
            >
              <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-[11px] shrink-0">
                <span>{t('sideLabel')}</span>
              </div>
              <div className="flex-1 grid grid-cols-3 gap-1.5 min-w-0">
                <button
                  onClick={() => handleSelectColor('white')}
                  disabled={isBotThinking}
                  className={`px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition min-w-0 ${
                    playerColor === 'white'
                      ? 'bg-slate-100 text-slate-900 ring-2 ring-emerald-400 shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700'
                  }`}
                  title={t('playWhiteDesc')}
                >
                  <span className="text-sm shrink-0">♔</span>
                  <span className="truncate">{t('playWhite')}</span>
                </button>

                <button
                  onClick={() => handleSelectColor('random')}
                  disabled={isBotThinking}
                  className="px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition bg-slate-800 text-slate-300 hover:text-cyan-300 hover:bg-slate-700 border border-slate-700 shadow-sm min-w-0"
                  title={t('playRandomDesc')}
                >
                  <Dices className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{t('playRandom')}</span>
                </button>

                <button
                  onClick={() => handleSelectColor('black')}
                  disabled={isBotThinking}
                  className={`px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition min-w-0 ${
                    playerColor === 'black'
                      ? 'bg-slate-950 text-white ring-2 ring-emerald-400 border border-slate-700 shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700'
                  }`}
                  title={t('playBlackDesc')}
                >
                  <span className="text-sm shrink-0">♚</span>
                  <span className="truncate">{t('playBlack')}</span>
                </button>
              </div>
            </div>}
          </section>

          {/* Right Column: Game Controls & PGN History */}
          <section className="space-y-3 order-3 min-w-0">
            {!mobile && <GameControls
              playerColor={playerColor}
              onSelectColor={handleSelectColor}
              onNewGame={handleNewGame}
              onTakeback={handleTakeback}
              canTakeback={takebacksRemaining !== 0 && moveHistory.length > 0}
              onFlipBoard={handleFlipBoard}
              theme={theme}
              onSelectTheme={setTheme}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              isBotThinking={isBotThinking}
            />}

            <MoveHistory moves={moveHistory} currentMoveIndex={moveHistory.length - 1} />

            {/* Principles Tips box */}
            <div className="bg-slate-850/60 border border-slate-700/60 rounded-xl p-3 text-xs text-slate-300 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-200 text-[11px] min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{t('keyRulesTitle')}</span>
                </div>
                <button
                  onClick={() => setIsBeginnerGuideOpen(true)}
                  className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 underline shrink-0"
                >
                  {t('navGuide')}
                </button>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-slate-400 text-[10px] leading-relaxed">
                <li>{t('keyRule1')}</li>
                <li>{t('keyRule2')}</li>
                <li>{t('keyRule3')}</li>
              </ul>
              <div className="mt-3 pt-2 border-t border-slate-700/40 text-center">
                <a
                  href="./privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors underline"
                >
                  {t('privacyPolicy')}
                </a>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Game Over Modal */}
      {gameOver && (
        <GameOverModal
          isOpen={gameOver.isOpen}
          result={gameOver.result}
          reason={gameOver.reason}
          level={level}
          playerColor={playerColor}
          eloDelta={lastGameResultInfo?.eloDelta}
          newElo={lastGameResultInfo?.newElo}
          unlockedLevelName={lastGameResultInfo?.unlockedLevelName}
          onRematch={handleQuickRestart}
          onChangeColor={() => {
            setGameOver(null);
            setIsNewGameModalOpen(true);
          }}
          onNextLevel={handleNextLevel}
          onAnalyze={handleTriggerAnalysis}
          onClose={() => setGameOver(null)}
        />
      )}

      {/* New Game / Side Chooser Modal */}
      {!mobile && <NewGameModal
        isOpen={isNewGameModalOpen}
        onClose={() => setIsNewGameModalOpen(false)}
        onSelectColor={startNewGameWithColor}
        botName={botName}
        botElo={level.elo}
      />}

      {/* Post-Game Analysis Modal */}
      <PostGameModal
        isOpen={isPostGameModalOpen}
        result={gameOver ? gameOver.result : 'in_progress'}
        reason={gameOver?.reason || t('gameInProgress')}
        report={gameReport}
        isAnalyzing={isAnalyzingGame}
        analysisProgress={analysisProgress}
        playerColor={playerColor}
        level={level}
        theme={theme}
        onRetryMistakes={handleOpenMistakeDrill}
        onRematch={handleQuickRestart}
        onNewGame={() => {
          setIsPostGameModalOpen(false);
          setIsNewGameModalOpen(true);
        }}
        onClose={() => setIsPostGameModalOpen(false)}
      />

      {/* Retry Mistakes Drill Modal */}
      {isMistakeDrillOpen && gameReport && (
        <MistakeDrill
          mistakes={gameReport.mistakesToRetry}
          playerColor={playerColor}
          theme={theme}
          onClose={() => setIsMistakeDrillOpen(false)}
        />
      )}

      {/* Player Profile & Stats Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        profile={profile}
        onUpdateProfile={setProfile}
        onClose={() => setIsProfileOpen(false)}
      />

      {/* Language Selection Modal (Shown at first launch or via Header badge button) */}
      {!mobile && <LanguageModal />}

      {/* Beginner Guidance & Chess Rules Onboarding Modal */}
      <BeginnerGuideModal
        isOpen={isBeginnerGuideOpen}
        onClose={handleCloseBeginnerGuide}
      />
    </div>
  );
};
