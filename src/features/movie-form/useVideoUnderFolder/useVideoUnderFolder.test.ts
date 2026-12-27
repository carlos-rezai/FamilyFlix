import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { useVideoUnderFolder } from './useVideoUnderFolder';

/**
 * Whether a film **Resolve**'s picked video can be linked: the containing read
 * of the path the **Path bridge** read for it. An answer overtaken by a later
 * pick changes nothing; a browser and an edit ask nothing.
 *
 * The containing read is a stubbed `fetch`; the bridge is `fakeFolderBridge`.
 */

const HEAT = 'Heat.1995.mp4';
const HEAT_PATH = 'E:/Films/Heat (1995)/Heat.1995.mp4';
const LANTERN = 'Lantern.2020.mp4';
const LANTERN_PATH = 'D:/Downloads/Lantern.2020.mp4';

const video = (name: string) => new File(['video bytes'], name);

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The containing read answers `libraryFolderId` for a path. */
const containing = (libraryFolderId: string | null) =>
  okResponse({ libraryFolderId });

const render = (resolve = true) =>
  renderHook(() => useVideoUnderFolder(resolve));

describe('useVideoUnderFolder, in the shell', () => {
  const bridge = fakeFolderBridge();

  it('answers the path of a video under a Library folder', async () => {
    bridge.setPathOf(HEAT, HEAT_PATH);
    fetchMock.mockResolvedValue(containing('films'));
    const { result } = render();
    expect(result.current.pathUnderFolder).toBeNull();

    act(() => result.current.readVideo(video(HEAT)));

    await waitFor(() => expect(result.current.pathUnderFolder).toBe(HEAT_PATH));
  });

  it('answers none for a video under no Library folder', async () => {
    bridge.setPathOf(LANTERN, LANTERN_PATH);
    fetchMock.mockResolvedValue(containing(null));
    const { result } = render();

    act(() => result.current.readVideo(video(LANTERN)));
    await act(async () => undefined);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.pathUnderFolder).toBeNull();
  });

  it('ignores an answer a later pick overtook', async () => {
    bridge.setPathOf(LANTERN, LANTERN_PATH);
    bridge.setPathOf(HEAT, HEAT_PATH);
    let answerHeat: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        answerHeat = resolve;
      })
    );
    fetchMock.mockResolvedValueOnce(containing(null));
    const { result } = render();

    act(() => result.current.readVideo(video(HEAT)));
    act(() => result.current.readVideo(video(LANTERN)));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await act(async () => answerHeat(containing('films')));

    expect(result.current.pathUnderFolder).toBeNull();
  });

  it('asks nothing when the Path bridge reads no path', () => {
    const { result } = render();

    act(() => result.current.readVideo(video('unknown.mp4')));

    expect(result.current.pathUnderFolder).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forgets the path when the slot is emptied', async () => {
    bridge.setPathOf(HEAT, HEAT_PATH);
    fetchMock.mockResolvedValue(containing('films'));
    const { result } = render();
    act(() => result.current.readVideo(video(HEAT)));
    await waitFor(() => expect(result.current.pathUnderFolder).toBe(HEAT_PATH));

    act(() => result.current.forgetVideo());

    expect(result.current.pathUnderFolder).toBeNull();
  });

  it('asks nothing on an edit', () => {
    bridge.setPathOf(HEAT, HEAT_PATH);
    const { result } = render(false);

    act(() => result.current.readVideo(video(HEAT)));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('useVideoUnderFolder, in a browser', () => {
  it('asks nothing, and answers none', () => {
    const { result } = render();

    act(() => result.current.readVideo(video(HEAT)));

    expect(result.current.pathUnderFolder).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
