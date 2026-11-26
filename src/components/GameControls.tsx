import React from 'react';
import { Color, ColorChoice, BoardTheme } from '../types/chess';
import { Language } from '../i18n/types';
import { useLanguage } from '../context/LanguageContext';
import { RotateCcw, Volume2, VolumeX, RefreshCw, Palette, Undo2, Dices, Crown } from 'lucide-react';

interface GameControlsProps {
  playerColor: Color;
  onSelectColor: (color: ColorChoice) => void;
  onNewGame: () => void;
  onTakeback: () => void;
  canTakeback: boolean;
  onFlipBoard: () => void;
  theme: BoardTheme;
  onSelectTheme: (theme: BoardTheme) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isBotThinking: boolean;
}

export const GameControls: React.FC<GameControlsProps> = ({
  playerColor,
  onSelectColor,
  onNewGame,
  onTakeback,
  canTakeback,
  onFlipBoard,
  theme,
  onSelectTheme,
  soundEnabled,
  onToggleSound,
  isBotThinking,
}) => {
  const { language, t } = useLanguage();

  return (
    <div className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-xl p-3 shadow-xl space-y-3">
      {/* Primary Actions: New Game & Takeback */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onNewGame}
          disabled={isBotThinking}
          className="py-2 px-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition shadow min-w-0 text-center leading-tight"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t('newGame')}</span>
        </button>

        <button
          onClick={onTakeback}
          disabled={!canTakeback || isBotThinking}
          className="py-2 px-2 bg-slate-700 hover:bg-slate-650 active:bg-slate-800 disabled:opacity-40 text-slate-200 font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5 transition border border-slate-600 min-w-0 text-center leading-tight"
        >
          <Undo2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t('takeback')}</span>
        </button>
      </div>

      {/* Color Selection & Board Flip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-700/50">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400 mr-0.5 font-medium">
            {t('sideLabel')}
          </span>
          <button
            onClick={() => onSelectColor('white')}
            className={`w-8 h-8 rounded-lg font-bold text-base border flex items-center justify-center transition shadow-sm ${
              playerColor === 'white'
                ? 'bg-slate-100 text-slate-900 border-emerald-400 ring-2 ring-emerald-400/40'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white hover:bg-slate-700'
            }`}
            title={t('playWhiteDesc')}
          >
            <Crown className="w-4 h-4 fill-slate-900 text-slate-900" />
          </button>
          <button
            onClick={() => onSelectColor('random')}
            className="w-8 h-8 rounded-lg font-bold text-xs border flex items-center justify-center transition shadow-sm bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-cyan-300 border-slate-700 hover:border-cyan-400/60"
            title={t('playRandomDesc')}
          >
            <Dices className="w-4 h-4 text-cyan-400" />
          </button>
          <button
            onClick={() => onSelectColor('black')}
            className={`w-8 h-8 rounded-lg font-bold text-base border flex items-center justify-center transition shadow-sm ${
              playerColor === 'black'
                ? 'bg-slate-950 text-white border-emerald-400 ring-2 ring-emerald-400/40 shadow-emerald-500/10'
                : 'bg-slate-900 text-slate-400 border-slate-750 hover:text-white hover:bg-slate-800'
            }`}
            title={t('playBlackDesc')}
          >
            <Crown className="w-4 h-4 fill-slate-100 text-slate-100" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onFlipBoard}
            className="p-1.5 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title={t('flipBoard')}
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleSound}
            className="p-1.5 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title={soundEnabled ? t('soundOff') : t('soundOn')}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </div>

      {/* Board Theme Selector */}
      <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-700/50 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            {t('boardTheme')}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1 w-full">
          {(['green', 'wood', 'blue', 'graphite'] as BoardTheme[]).map((thm) => {
            const labels: Record<BoardTheme, Record<Language, string>> = {
              green: { ru: 'Турнир', en: 'Green', tr: 'Yeşil', he: 'ירוק', uk: 'Турнір', es: 'Verde', de: 'Grün', fr: 'Tournoi' },
              wood: { ru: 'Дерево', en: 'Wood', tr: 'Ahşap', he: 'עץ', uk: 'Дерево', es: 'Madera', de: 'Holz', fr: 'Bois' },
              blue: { ru: 'Синий', en: 'Blue', tr: 'Mavi', he: 'כחול', uk: 'Синя', es: 'Azul', de: 'Blau', fr: 'Bleu' },
              graphite: { ru: 'Графит', en: 'OLED', tr: 'Grafit', he: 'גרפיט', uk: 'Графіт', es: 'Grafito', de: 'Graphit', fr: 'Graphite' },
            };
            return (
              <button
                key={thm}
                onClick={() => onSelectTheme(thm)}
                className={`px-1 py-1 rounded text-[10px] font-semibold transition uppercase text-center truncate min-w-0 ${
                  theme === thm
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-700/60 text-slate-400 hover:text-slate-200'
                }`}
                title={labels[thm][language] || labels[thm].ru}
              >
                {labels[thm][language] || labels[thm].ru}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
