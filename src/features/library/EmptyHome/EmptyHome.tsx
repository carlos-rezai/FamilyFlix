import { useNavigate } from 'react-router-dom';

import { Button, FolderIcon } from '@/primitives';
import { addFolderPath } from '@/utils';
import { Block, Line, Root, Tile, Title } from './EmptyHome.styles';

/**
 * The **Empty home**, from `page.LibraryPage`: what every **Library tab** draws
 * under the header while the library holds no title. Its one button opens
 * Settings with the path field focused.
 */
export function EmptyHome() {
  const navigate = useNavigate();

  return (
    <Root>
      <Block>
        <Tile aria-hidden="true">
          <FolderIcon size={34} />
        </Tile>
        <Title>Your shelves are empty</Title>
        <Line>Add a folder to start filling your shelves.</Line>
        <Button
          label="Add a folder"
          size="lg"
          onClick={() => navigate(addFolderPath())}
        />
      </Block>
    </Root>
  );
}
