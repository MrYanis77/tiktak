import type { ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useColor, type ColorName } from './tokens';
import { UICON_PATHS, UICON_VIEWBOX, type UiconName } from './uicons-paths';

/**
 * Icônes UIcons de Magnific (ex-Freepik / Flaticon), dessinées en SVG.
 * Tracés générés par scripts/build-uicons.js (y ajouter une icône puis relancer le script).
 * Licence gratuite : mention « Uicons by Flaticon », affichée dans Paramètres.
 */
export type IconProps = {
  size?: number;
  /** Nom de couleur du thème (`'muted'`, `'accent'`…) ou couleur brute. Par défaut : texte. */
  color?: ColorName | (string & {});
  /** Variante pleine (états actifs : aimé, sauvegardé, onglet courant). */
  solid?: boolean;
  style?: StyleProp<ViewStyle>;
};

export type IconComponent = ComponentType<IconProps>;

export function Uicon({ name, size = 20, color, solid, style }: IconProps & { name: UiconName }) {
  const fill = useColor(color);
  return (
    <Svg width={size} height={size} viewBox={UICON_VIEWBOX} style={style} pointerEvents="none">
      <Path d={UICON_PATHS[solid ? 'solid' : 'regular'][name]} fill={fill} />
    </Svg>
  );
}

const icon = (name: UiconName): IconComponent => {
  const C = (props: IconProps) => <Uicon name={name} {...props} />;
  C.displayName = `Icon(${name})`;
  return C;
};

/* Navigation */
export const HomeIcon = icon('home');
export const ExploreIcon = icon('compass-alt');
export const PlusIcon = icon('plus');
export const CreateIcon = icon('square-plus');
export const ChatIcon = icon('comment-dots');
export const UserIcon = icon('user');
export const SearchIcon = icon('search');

/* Flux */
export const HeartIcon = icon('heart');
export const CommentIcon = icon('comment');
export const BookmarkIcon = icon('bookmark');
export const SendIcon = icon('paper-plane');
export const DotsIcon = icon('menu-dots');
export const DotsVerticalIcon = icon('menu-dots-vertical');
export const PlayIcon = icon('play');
export const PauseIcon = icon('pause');
export const VolumeIcon = icon('volume');
export const VolumeMuteIcon = icon('volume-mute');
export const ExpandIcon = icon('expand');
export const BulbIcon = icon('bulb');
export const FlameIcon = icon('flame');
export const StarIcon = icon('star');
export const SparklesIcon = icon('sparkles');

/* Général */
export const BackIcon = icon('angle-small-left');
export const ChevronRightIcon = icon('angle-small-right');
export const ArrowUpRightIcon = icon('arrow-up-right');
export const CheckIcon = icon('check');
export const CloseIcon = icon('cross-small');
export const CheckCircleIcon = icon('check-circle');
export const CrossCircleIcon = icon('cross-circle');
export const SettingsIcon = icon('settings');
export const FiltersIcon = icon('settings-sliders');
export const UsersIcon = icon('users');
export const UserCheckIcon = icon('user-check');
export const TrophyIcon = icon('trophy');
export const MedalIcon = icon('medal');
export const CrownIcon = icon('crown');
export const ClockIcon = icon('clock');
export const HourglassIcon = icon('hourglass-end');
export const HistoryIcon = icon('time-past');
export const CameraIcon = icon('camera');
export const VideoIcon = icon('video-camera');
export const PhoneIcon = icon('phone-call');
export const EditIcon = icon('edit');
export const DownloadIcon = icon('download');
export const FlagIcon = icon('flag');
export const MoonIcon = icon('moon-stars');
export const SunIcon = icon('sun');
export const ContrastIcon = icon('circle-half-stroke');
export const DeviceIcon = icon('mobile');
export const ImageIcon = icon('picture');
export const BellIcon = icon('bell');
export const LockIcon = icon('lock');
export const EyeIcon = icon('eye');
export const EyeCrossedIcon = icon('eye-crossed');
export const UserAddIcon = icon('user-add');
export const DocumentIcon = icon('document');
export const TrashIcon = icon('trash');
export const ExitIcon = icon('exit');
export const InfoIcon = icon('info');
export const ChildIcon = icon('child-head');
export const StatsIcon = icon('stats');
export const MailIcon = icon('envelope');
export const KeyIcon = icon('key');
export const LinkIcon = icon('link');
export const CopyIcon = icon('copy');
export const RefreshIcon = icon('refresh');
export const ShieldCheckIcon = icon('shield-check');
export const ShieldAlertIcon = icon('shield-exclamation');
export const WarningIcon = icon('triangle-warning');
export const BadgeCheckIcon = icon('badge-check');
export const QuizIcon = icon('lightbulb-question');
export const WaveIcon = icon('hand-wave');
export const GridIcon = icon('grid');
export const ExportIcon = icon('file-export');
export const ImagesIcon = icon('images');
export const ClapperIcon = icon('clapperboard');
export const FamilyIcon = icon('family');
export const BanIcon = icon('ban');
export const MinusIcon = icon('minus-small');
export const BackspaceIcon = icon('delete');

/* Thèmes */
export const PhysicsIcon = icon('physics');
export const BankIcon = icon('bank');
export const NewspaperIcon = icon('newspaper');
export const MicrochipIcon = icon('microchip');
export const ThoughtIcon = icon('thought-bubble');
export const ChartIcon = icon('chart-line-up');
export const HeartRateIcon = icon('heart-rate');
export const LeafIcon = icon('leaf');
export const PaletteIcon = icon('palette');
