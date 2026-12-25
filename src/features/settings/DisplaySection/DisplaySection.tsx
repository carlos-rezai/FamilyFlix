import { PillTabs } from '@/components';
import { Toggle } from '@/primitives';
import { useDisplayPreference } from '@/App/useDisplayPreference/useDisplayPreference';
import { libraryTabOptions } from '@/utils';

import { Card, GroupHeading, Row, RowDesc, RowTitle } from '../section.styles';

/**
 * The Settings hub's Display **Settings group**: the `Display` **Group
 * heading** over one **Section card** holding seven rows: _Ultrawide margins_,
 * _Fill in ratings from TMDB_, _Show video quality_, _First genre only_,
 * _Half-star rating filter_, _Moving backdrop_ (each a title, its line and the
 * `Toggle` on the right) and _Start on_, whose **Pill tabs** choose the
 * **Start tab** with no snackbar. _Show video quality_ turns the **Quality
 * tag** on the posters on or off; _First genre only_ is **Lead genre only**,
 * read by the server, so it changes nothing here but its own switch.
 * _Half-star rating filter_ is **Half-star bands**, off by default: on, the
 * Rating filter lists the half-star chips (`5`, `4.5` down to `0`) and the
 * Poster cards print their ratings as percents; the server never reads it.
 * _Moving backdrop_, off by default, plays a title's **Backdrop clip** behind
 * its page. The whole row of these two waits for the read. All read and write through
 * `useDisplayPreference`, so the **Content frame** follows a press at once.
 * Each control is not drawn while its value is `null`: **Blank until it
 * lands**.
 */
export function DisplaySection() {
  const {
    ultrawideMargins,
    setUltrawideMargins,
    tmdbRatings,
    setTmdbRatings,
    qualityTags,
    setQualityTags,
    leadGenreOnly,
    setLeadGenreOnly,
    halfStarBands,
    setHalfStarBands,
    movingBackdrop,
    setMovingBackdrop,
    startTab,
    setStartTab,
  } = useDisplayPreference();

  return (
    <>
      <GroupHeading>Display</GroupHeading>
      <Card>
        <Row>
          <div>
            <RowTitle>Ultrawide margins</RowTitle>
            <RowDesc>
              Keep everything in the middle of a very wide screen, so the rows
              fit without turning your head. Smaller screens look the same
              either way.
            </RowDesc>
          </div>
          {ultrawideMargins === null ? null : (
            <Toggle
              checked={ultrawideMargins}
              label="Ultrawide margins"
              onToggle={() => {
                void setUltrawideMargins(!ultrawideMargins);
              }}
            />
          )}
        </Row>
        <Row>
          <div>
            <RowTitle>Fill in ratings from TMDB</RowTitle>
            <RowDesc>
              When the family hasn&apos;t rated a title, show TMDB&apos;s score
              as its stars, marked TMDB. Your own ratings always come first.
            </RowDesc>
          </div>
          {tmdbRatings === null ? null : (
            <Toggle
              checked={tmdbRatings}
              label="Fill in ratings from TMDB"
              onToggle={() => {
                void setTmdbRatings(!tmdbRatings);
              }}
            />
          )}
        </Row>
        <Row>
          <div>
            <RowTitle>Show video quality</RowTitle>
            <RowDesc>
              Tag each poster with how sharp its video is: 4K, 1080p, 720p, 480p
              or SD.
            </RowDesc>
          </div>
          {qualityTags === null ? null : (
            <Toggle
              checked={qualityTags}
              label="Show video quality"
              onToggle={() => {
                void setQualityTags(!qualityTags);
              }}
            />
          )}
        </Row>
        <Row>
          <div>
            <RowTitle>First genre only</RowTitle>
            <RowDesc>
              Show each title only under its first genre, so it sits in one row
              and on one genre page. Off, a title shows under every genre
              it&apos;s filed in.
            </RowDesc>
          </div>
          {leadGenreOnly === null ? null : (
            <Toggle
              checked={leadGenreOnly}
              label="First genre only"
              onToggle={() => {
                void setLeadGenreOnly(!leadGenreOnly);
              }}
            />
          )}
        </Row>
        {halfStarBands === null ? null : (
          <Row>
            <div>
              <RowTitle>Half-star rating filter</RowTitle>
              <RowDesc>
                Pick ratings by half stars, so 2.5 shows titles from 2.5 to 2.9
                stars, and show each poster&apos;s rating as a percent. Off, the
                filter picks whole stars and posters show the score out of ten.
              </RowDesc>
            </div>
            <Toggle
              checked={halfStarBands}
              label="Half-star rating filter"
              onToggle={() => {
                void setHalfStarBands(!halfStarBands);
              }}
            />
          </Row>
        )}
        {movingBackdrop === null ? null : (
          <Row>
            <div>
              <RowTitle>Moving backdrop</RowTitle>
              <RowDesc>
                Play a short, silent clip from the movie or show behind its
                page. FamilyFlix makes the clips little by little in the
                background and keeps them in its media folder, about 1 MB each.
                Off, the page shows its picture.
              </RowDesc>
            </div>
            <Toggle
              checked={movingBackdrop}
              label="Moving backdrop"
              onToggle={() => {
                void setMovingBackdrop(!movingBackdrop);
              }}
            />
          </Row>
        )}
        <Row $last>
          <div>
            <RowTitle>Start on</RowTitle>
            <RowDesc>
              Which shelf FamilyFlix opens on. You can still switch between
              Movies, Series and Playlists at the top of the library.
            </RowDesc>
          </div>
          {startTab === null ? null : (
            <PillTabs
              label="Start on"
              options={libraryTabOptions()}
              value={startTab}
              onChange={(tab) => {
                void setStartTab(tab);
              }}
            />
          )}
        </Row>
      </Card>
    </>
  );
}
