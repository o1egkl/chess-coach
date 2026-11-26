import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  BookOpen,
  Compass,
  ShieldAlert,
  AlertTriangle,
  Lightbulb,
  Undo2,
  Crown,
  Sparkles,
  Target,
  BarChart2,
  X,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

interface BeginnerGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'start' | 'rules' | 'tips';

export const BeginnerGuideModal: React.FC<BeginnerGuideModalProps> = ({ isOpen, onClose }) => {
  const { t, isRtl } = useLanguage();
  const [activeTab, setActiveTab] = useState<GuideTab>('start');

  if (!isOpen) return null;

  const pieces = [
    { symbol: '♙', name: t('guidePiecePawn'), pts: '1', desc: t('guidePiecePawnDesc') },
    { symbol: '♘', name: t('guidePieceKnight'), pts: '3', desc: t('guidePieceKnightDesc') },
    { symbol: '♗', name: t('guidePieceBishop'), pts: '3', desc: t('guidePieceBishopDesc') },
    { symbol: '♖', name: t('guidePieceRook'), pts: '5', desc: t('guidePieceRookDesc') },
    { symbol: '♕', name: t('guidePieceQueen'), pts: '9', desc: t('guidePieceQueenDesc') },
    { symbol: '♔', name: t('guidePieceKing'), pts: '∞', desc: t('guidePieceKingDesc') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-slate-100"
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative glows (clipped within rounded modal bounds) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className="w-28 h-28 bg-emerald-500/15 rounded-full blur-2xl" />
        </div>

        {/* Header */}
        <div className="relative flex items-start justify-between gap-2 p-4 sm:p-5 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-md shrink-0">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white flex flex-wrap items-center gap-1.5 leading-tight">
                <span>{t('guideTitle')}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {t('guideBeginnerBadge')}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 break-words">{t('guideSubtitle')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-3 flex-shrink-0">
          <div className="grid grid-cols-3 gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            {[
              { id: 'start' as GuideTab, label: t('guideTabStart') },
              { id: 'rules' as GuideTab, label: t('guideTabRules') },
              { id: 'tips' as GuideTab, label: t('guideTabTips') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition text-center leading-tight min-w-0 break-words ${
                  activeTab === tab.id
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1 min-h-0 space-y-4">
          {activeTab === 'start' && (
            <>
              {/* How to make moves */}
              <div className="bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-300">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{t('guideWelcomeHeading')}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed break-words">
                  {t('guideWelcomeBody')}
                </p>
              </div>

              {/* 4 Built-in Coach Tools */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {t('guideCoachToolsTitle')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-3 flex items-start gap-2.5 min-w-0">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-white">{t('threatRadar')}</div>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                        {t('guideToolRadarDesc')}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-3 flex items-start gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-white">{t('blunderShield')}</div>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                        {t('guideToolShieldDesc')}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-3 flex items-start gap-2.5 min-w-0">
                    <Lightbulb className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-white">{t('guideToolHintsTitle')}</div>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                        {t('guideToolHintsDesc')}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-3 flex items-start gap-2.5 min-w-0">
                    <Undo2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-white">{t('takeback')}</div>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                        {t('guideToolTakebackDesc')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'rules' && (
            <>
              {/* Objective: Check & Checkmate */}
              <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-2.5">
                <Crown className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <div className="font-bold text-xs sm:text-sm text-amber-300">
                    {t('guideGoalHeading')}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed break-words">
                    {t('guideGoalBody')}
                  </p>
                </div>
              </div>

              {/* Pieces grid */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {t('guidePiecesHeading')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {pieces.map((p) => (
                    <div
                      key={p.name}
                      className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-2.5 flex items-start gap-2.5 min-w-0"
                    >
                      <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-2xl shrink-0">
                        {p.symbol}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-xs text-white truncate">{p.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-900 text-amber-300 border border-slate-700 shrink-0">
                            {p.pts}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                          {p.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Special rules */}
              <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                <div className="font-bold text-xs text-cyan-300">{t('guideSpecialRulesTitle')}</div>
                <p className="break-words">• {t('guideRuleCastling')}</p>
                <p className="break-words">• {t('guideRulePromotion')}</p>
                <p className="break-words">• {t('guideRuleStalemate')}</p>
              </div>
            </>
          )}

          {activeTab === 'tips' && (
            <>
              {/* 3 Golden Principles */}
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-emerald-300">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>{t('keyRulesTitle')}</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="break-words">{t('guideTip1')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="break-words">{t('guideTip2')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="break-words">{t('guideTip3')}</span>
                  </li>
                </ul>
              </div>

              {/* Progression & Practice modes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-3 space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-cyan-300">
                    <Target className="w-4 h-4 shrink-0" />
                    <span>{t('puzzles')}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug break-words">
                    {t('guideModePuzzlesDesc')}
                  </p>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-3 space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-amber-300">
                    <BarChart2 className="w-4 h-4 shrink-0" />
                    <span>{t('navReview')}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug break-words">
                    {t('guideModeReviewDesc')}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="relative p-4 sm:p-5 border-t border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          {activeTab !== 'tips' ? (
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'start' ? 'rules' : 'tips')}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <span>{t('guideNextSection')}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">{t('guideReadyNote')}</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition transform active:scale-95 ml-auto"
          >
            {t('guideStartPlaying')}
          </button>
        </div>
      </div>
    </div>
  );
};
