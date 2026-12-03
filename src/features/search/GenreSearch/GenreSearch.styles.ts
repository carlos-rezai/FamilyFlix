import styled from 'styled-components';

/**
 * Where the search sits in the **Genre header**, not what it looks like
 * (design decision 3 of issue 761). It takes the line's free room and pins the
 * bar to its right, so on one line the search sits just before the **Genre
 * header end** as it did beside the old spacer, and on two it sits at the right
 * of the first. The `margin-left: auto` is the decision's own rule; the growth
 * is what keeps it from floating midway, since a lone bar capped at 250px would
 * share the free room with the end's auto margin.
 *
 * Not a spacer: it adds no gap of its own, so the line wraps no earlier.
 * `min-width: 0` lets it give up width before the end, which never shrinks.
 */
export const Slot = styled.div`
  display: flex;
  justify-content: flex-end;
  flex: 1 1 auto;
  min-width: 0;
  margin-left: auto;
`;
