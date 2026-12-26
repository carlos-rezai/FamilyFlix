import { Modal } from '@/components';
import { InfoRingIcon } from '@/primitives';
import {
  Example,
  Examples,
  Glyph,
  Mono,
  Panel,
  Rule,
  Words,
} from './ArrangeFoldersDialog.styles';

const FILM = [
  'Heat (1995)\\',
  '  Heat.mkv',
  '  Images\\poster.jpg',
  '  Images\\backdrop.jpg',
  '  Subtitles\\English.srt',
].join('\n');

const SERIES = [
  'The Show (2019)\\',
  '  Images\\poster.jpg',
  '  Season 01\\',
  '    The Show S01E01.mkv',
  '    Images\\poster.jpg',
  '    Images\\Stills\\S01E01.jpg',
  '    Subtitles\\S01E01\\English.srt',
].join('\n');

export interface ArrangeFoldersDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * _How to arrange your folders_, from `feat.ArrangeFoldersDialog.dc.html`: the
 * folder layout in two examples, then its rules.
 */
export function ArrangeFoldersDialog({
  open,
  onClose,
}: ArrangeFoldersDialogProps) {
  return (
    <Modal
      open={open}
      title="How to arrange your folders"
      size="wide"
      onClose={onClose}
    >
      <Panel>
        <Glyph>
          <InfoRingIcon size={18} />
        </Glyph>
        <Words>
          <Examples>
            <Example>{FILM}</Example>
            <Example>{SERIES}</Example>
          </Examples>
          <Rule>
            A folder with one video is a film; one with Season folders (
            <Mono>Season 01</Mono>) is a series.
          </Rule>
          <Rule>
            A video on its own, outside any title’s folder, is left where it is.
            It needs its own folder.
          </Rule>
          <Rule>
            Each episode’s number comes from its filename (<Mono>S01E03</Mono>,{' '}
            <Mono>1x03</Mono>), its season from its Season folder.
          </Rule>
          <Rule>
            Art goes in <Mono>{'Images\\'}</Mono>, named ending in{' '}
            <Mono>poster</Mono> or <Mono>backdrop</Mono>; subtitles go in{' '}
            <Mono>{'Subtitles\\'}</Mono>. Anything it can’t place lands in the
            review list.
          </Rule>
          <Rule>
            FamilyFlix keeps a sheet of each folder’s titles in{' '}
            <Mono>{'_meta\\familyflix-library.csv'}</Mono> and reads it first,
            so a sync after a reset or on another computer brings every title
            back as it was, ratings, hearts and what’s been watched included.
          </Rule>
        </Words>
      </Panel>
    </Modal>
  );
}
