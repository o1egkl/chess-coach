import React, { useState } from 'react';
import { CHESS_LEVELS, getLevelName, getLevelRank, getLevelDescription, getLevelMistakes, getLevelSupport, getLevelRequirement } from '../config/levels';
import { LevelConfig, League, BotProgress } from '../types/chess';
import { useLanguage } from '../context/LanguageContext';
import { Trophy, Shield, Swords, ChevronDown, ChevronUp, Lock, CheckCircle2 } from 'lucide-react';

interface LevelSelectorProps {
  currentLevel: LevelConfig;
  onSelectLevel: (level: LevelConfig) => void;
  botProgress?: Record<number, BotProgress>;
  disabled?: boolean;
}

export const LevelSelector: React.FC<LevelSelectorProps> = ({
  currentLevel,
  onSelectLevel,
  botProgress,
  disabled = false,
}) => {
  const { language, t } = useLanguage();
  const [selectedLeague, setSelectedLeague] = useState<League>(currentLevel.league);
  const [expandedLevelId, setExpandedLevelId] = useState<number | null>(currentLevel.id);

  const leagueLabels: Record<League, { title: string; shortTitle: string; icon: React.ReactNode; range: string }> = {
    beginner: {
      title: t('leagueBeginnersTitle'),
      shortTitle: t('leagueBegTab'),
      icon: <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
      range: t('leagueBeginnersSubtitle'),
    },
    club: {
      title: t('leagueClubTitle'),
      shortTitle: t('leagueClubTab'),
      icon: <Swords className="w-3.5 h-3.5 text-blue-400 shrink-0" />,
      range: t('leagueClubSubtitle'),
    },
    master: {
      title: t('leagueMasterTitle'),
      shortTitle: t('leagueMasterTab'),
      icon: <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
      range: t('leagueMasterSubtitle'),
    },
  };

  const filteredLevels = CHESS_LEVELS.filter((l) => l.league === selectedLeague);

  return (
    <div className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-xl p-3 sm:p-4 shadow-xl flex flex-col space-y-3 overflow-hidden min-w-0">
      {/* League Tabs */}
      <div className="grid grid-cols-3 gap-1 bg-slate-900/80 p-1 rounded-lg border border-slate-800 text-xs">
        {(['beginner', 'club', 'master'] as League[]).map((league) => (
          <button
            key={league}
            onClick={() => setSelectedLeague(league)}
            className={`py-1.5 px-1 rounded-md flex flex-col items-center justify-center font-semibold transition-all min-w-0 ${
              selectedLeague === league
                ? 'bg-slate-750 text-white shadow bg-slate-800 border border-slate-600'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
            title={leagueLabels[league].title}
          >
            <div className="flex flex-col items-center justify-center gap-0.5 max-w-full min-w-0">
              {leagueLabels[league].icon}
              <span className="truncate text-[10px] sm:text-[11px] leading-tight max-w-full">{leagueLabels[league].shortTitle}</span>
            </div>
            <span className="text-[9px] text-slate-400 mt-0.5 truncate max-w-full">
              {league === 'beginner' ? '400–1000' : league === 'club' ? '1150–1750' : '1900–2420+'}
            </span>
          </button>
        ))}
      </div>

      {/* Level List */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
        {filteredLevels.map((lvl) => {
          const isCurrent = lvl.id === currentLevel.id;
          const isExpanded = expandedLevelId === lvl.id;
          const stat = botProgress ? botProgress[lvl.id] : undefined;
          const isUnlocked = stat ? stat.unlocked : true;
          const isBeaten = stat ? stat.wins > 0 : false;
          const botName = getLevelName(lvl, language);
          const botRank = getLevelRank(lvl, language);

          return (
            <div
              key={lvl.id}
              className={`border rounded-lg transition-all ${
                isCurrent
                  ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg'
                  : !isUnlocked
                  ? 'bg-slate-900/40 border-slate-800 opacity-60'
                  : isBeaten
                  ? 'bg-emerald-950/15 border-emerald-500/30'
                  : 'bg-slate-850/60 border-slate-700/60 hover:border-slate-600 hover:bg-slate-800/50'
              }`}
            >
              {/* Header row */}
              <div
                onClick={() => {
                  if (!disabled && isUnlocked) {
                    onSelectLevel(lvl);
                    setExpandedLevelId(isExpanded ? null : lvl.id);
                  } else if (!isUnlocked) {
                    setExpandedLevelId(isExpanded ? null : lvl.id);
                  }
                }}
                className={`flex items-center justify-between gap-2 p-2.5 select-none ${
                  isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="text-xl sm:text-2xl shrink-0">{lvl.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs sm:text-sm text-slate-100 break-words">
                        {lvl.id}. {botName}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500 text-slate-950 rounded shrink-0 whitespace-nowrap">
                          {t('inGameActive')}
                        </span>
                      )}
                      {!isUnlocked && (
                        <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-800 text-slate-400 rounded flex items-center gap-1 shrink-0 whitespace-nowrap">
                          <Lock className="w-2.5 h-2.5" /> {t('locked')}
                        </span>
                      )}
                      {isBeaten && (
                        <span
                          className="text-emerald-400"
                          title={t('completedWins', { wins: stat?.wins || 0 })}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                      <span className="truncate max-w-full">{botRank}</span>
                      <span>•</span>
                      <span className="font-mono text-amber-400 font-semibold whitespace-nowrap">
                        {lvl.elo} {t('elo')}
                      </span>
                      {stat && stat.wins > 0 && (
                        <span className="text-[10px] text-emerald-400 font-mono whitespace-nowrap">
                          • {stat.wins} {t('winsWord')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedLevelId(isExpanded ? null : lvl.id);
                    }}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Collapsible Details */}
              {isExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-700/40 text-xs text-slate-300 space-y-2 bg-slate-900/40">
                  <p className="text-slate-300 italic">{getLevelDescription(lvl, language)}</p>

                  <div className="grid grid-cols-1 gap-1 text-[11px] pt-1">
                    <div>
                      <span className="text-slate-400">{t('typicalMistakes')}: </span>
                      <span className="text-rose-300">{getLevelMistakes(lvl, language)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">{t('coachSupport')}: </span>
                      <span className="text-emerald-300">{getLevelSupport(lvl, language)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">{t('winRequirement')}: </span>
                      <span className="text-amber-300 font-semibold">{getLevelRequirement(lvl, language)}</span>
                    </div>
                  </div>

                  {!isCurrent && isUnlocked && (
                    <button
                      disabled={disabled}
                      onClick={() => onSelectLevel(lvl)}
                      className="w-full mt-2 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold rounded text-xs transition shadow"
                    >
                      {t('playWithThisBot', { elo: lvl.elo })}
                    </button>
                  )}

                  {!isUnlocked && (
                    <div className="w-full mt-2 py-1.5 px-2 bg-slate-800/80 border border-slate-700 text-slate-400 rounded text-center text-[11px] flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {t('defeatBotToUnlock', { bot: getLevelName(CHESS_LEVELS[lvl.id - 2] || CHESS_LEVELS[0], language) })}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
