import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, Circle, Dices, Globe, Palette, Radar, RefreshCw, Settings, Type, User, Volume2, Lightbulb, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getLevelName } from '../config/levels';
import type { BoardTheme, ColorChoice, LevelConfig, PlayerProfile } from '../types/chess';
import { LANGUAGE_OPTIONS } from './LanguageModal';
import { LevelSelector } from './LevelSelector';
import { themeLabels } from './GameControls';

export const menuText = {
  ru: ['Ещё','Настройки','Язык','Размер интерфейса','Звук ходов','Советы тренера','Соперник','Начать партию','Готово','Стандартный','Крупный','Очень крупный'],
  en: ['More','Settings','Language','Interface size','Move sounds','Coach tips','Opponent','Start game','Done','Standard','Large','Extra large'],
  uk: ['Ще','Налаштування','Мова','Розмір інтерфейсу','Звук ходів','Поради тренера','Суперник','Почати партію','Готово','Стандартний','Великий','Дуже великий'],
  he: ['עוד','הגדרות','שפה','גודל הממשק','צלילי מהלכים','עצות המאמן','יריב','התחלת משחק','סיום','רגיל','גדול','גדול מאוד'],
  es: ['Más','Ajustes','Idioma','Tamaño de interfaz','Sonido de jugadas','Consejos','Rival','Iniciar partida','Listo','Normal','Grande','Muy grande'],
  de: ['Mehr','Einstellungen','Sprache','Oberflächengröße','Zugtöne','Trainertipps','Gegner','Partie starten','Fertig','Standard','Groß','Sehr groß'],
  tr: ['Diğer','Ayarlar','Dil','Arayüz boyutu','Hamle sesleri','Antrenör ipuçları','Rakip','Oyunu başlat','Tamam','Standart','Büyük','Çok büyük'],
  fr: ['Plus','Paramètres','Langue','Taille de l’interface','Son des coups','Conseils','Adversaire','Jouer','Terminé','Standard','Grand','Très grand'],
} as const;

export type Panel = 'more' | 'settings' | 'new' | 'language' | 'bots' | 'scale' | 'theme';
interface Props {
  initial: Panel;
  close: () => void;
  profile: PlayerProfile;
  openProfile: () => void;
  openGuide: () => void;
  level: LevelConfig;
  busy: boolean;
  start: (color: ColorChoice, opponent: LevelConfig) => void;
  theme: BoardTheme;
  setTheme: (theme: BoardTheme) => void;
  scale: number;
  setScale: (size: number) => void;
  sound: boolean;
  toggleSound: () => void;
  hints: boolean;
  toggleHints: () => void;
  radar: boolean;
  toggleRadar: () => void;
  flipped: boolean;
  flip: () => void;
}

export function MobileMenu(p: Props) {
  const { language, setLanguage, t } = useLanguage();
  const [more, settings, lang, scale, sound, hints, rival, start, done, ...sizes] = menuText[language];
  const [stack, setStack] = useState<Panel[]>(p.initial === 'bots' ? ['new','bots'] : [p.initial]);
  const [opponent, setOpponent] = useState(p.level);
  const [color, setColor] = useState<ColorChoice>('white');
  const dialog = useRef<HTMLDialogElement>(null);
  const page = stack[stack.length - 1];
  const go = (next: Panel) => setStack([...stack, next]);
  const back = () => stack.length > 1 ? setStack(stack.slice(0,-1)) : p.close();
  const title = { more, settings, language: lang, scale, bots: rival, new: t('newGame'), theme: t('boardTheme') }[page];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => { dialog.current?.scrollTo(0,0); }, [page]);

  function row(icon: ReactNode, label: string, click: () => void, detail = '', selected?: boolean, disabled = false) {
    return <button key={label} className="menu-row" onClick={click} aria-pressed={selected} disabled={disabled}>
      <span className="menu-icon">{icon}</span>
      <span className="flex-1"><bdi>{label}</bdi>{detail && <small>{detail}</small>}</span>
      {selected === undefined ? <ChevronRight className="rtl:rotate-180"/> : selected ? <CheckCircle2/> : <Circle/>}
    </button>;
  }
  function toggle(icon: ReactNode, label: string, on: boolean, click: () => void) {
    return <button className="menu-row" role="switch" aria-checked={on} onClick={click}>
      {icon}<span className="flex-1">{label}</span><span className="menu-switch"/>
    </button>;
  }
  const languageRow = row(<Globe/>, lang, () => go('language'), t('currentLanguageName'));
  const opponentRow = row(opponent.avatar, getLevelName(opponent, language), () => go('bots'), opponent.elo + ' ' + t('elo'), undefined, p.busy);
  const swatch = (name: BoardTheme) => <span className={'swatch ' + name}/>;
  return <dialog ref={dialog} className="mobile-menu" aria-label={title} onCancel={e => { e.preventDefault(); back(); }}>
    <div className="menu-heading">
      <button aria-label={t('close')} onClick={back}>{stack.length > 1 ? <ArrowLeft className="rtl:rotate-180"/> : <X/>}</button>
      <h2>{title}</h2>
    </div>
    <div className="menu-list">
      {page === 'more' && <>
        {row(<Settings/>, settings, () => go('settings'))}
        {languageRow}
        {row(<User/>, t('profileTitle'), p.openProfile, p.profile.name)}
        {row(<BookOpen/>, t('navGuide'), p.openGuide)}
        {row(<Dices/>, t('newGame'), () => go('new'), '', undefined, p.busy)}
      </>}
      {page === 'settings' && <>
        {languageRow}
        {row(<Type/>, scale, () => go('scale'), p.scale + '%')}
        {row(swatch(p.theme), t('boardTheme'), () => go('theme'), themeLabels[p.theme][language])}
        {toggle(<RefreshCw/>, t('flipBoard'), p.flipped, p.flip)}
        {toggle(<Volume2/>, sound, p.sound, p.toggleSound)}
        {toggle(<Lightbulb/>, hints, p.hints, p.toggleHints)}
        {p.level.hasHeatmap && toggle(<Radar/>, t('threatRadar'), p.radar, p.toggleRadar)}
      </>}
      {page === 'language' && LANGUAGE_OPTIONS.map(o => row(o.code.toUpperCase(), o.name, () => setLanguage(o.code), '', language === o.code))}
      {page === 'scale' && [100,115,130].map((n,i) => row(<span style={{fontSize:n+'%'}}>Aa</span>, sizes[i], () => p.setScale(n), n+'%', p.scale === n))}
      {page === 'theme' && (Object.keys(themeLabels) as BoardTheme[]).map(n => row(swatch(n), themeLabels[n][language], () => p.setTheme(n), '', p.theme === n))}
      {page === 'new' && <>
        <h3>{rival}</h3>{opponentRow}
        <h3>{t('chooseColor')}</h3>
        {row('♔',t('playWhite'),() => setColor('white'),t('playWhiteDesc'),color==='white')}
        {row(<Dices/>,t('playRandom'),() => setColor('random'),t('playRandomDesc'),color==='random')}
        {row('♚',t('playBlack'),() => setColor('black'),t('playBlackDesc'),color==='black')}
      </>}
      {page === 'bots' && <LevelSelector currentLevel={opponent} onSelectLevel={setOpponent} botProgress={p.profile.botProgress} disabled={p.busy}/>}
    </div>
    {page !== 'more' && <footer><button className="mobile-primary" disabled={page==='new' && p.busy}
      onClick={page === 'new' ? () => p.start(color, opponent) : back}>{page==='new' ? start : done}</button></footer>}
  </dialog>;
}
