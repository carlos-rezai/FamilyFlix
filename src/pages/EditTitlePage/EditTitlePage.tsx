import { MovieForm } from '@/features/movie-form/MovieForm/MovieForm';
import { MaintainerLayout } from '@/layouts/MaintainerLayout/MaintainerLayout';

/**
 * `/edit`: the form over a title already held, or over a sync's **Problem**.
 * Composition only: the **Maintainer surface** around the **Movie form**. The
 * `PageHeader` inside the sheet is the form's own, because its heading is the
 * form's state, and which of its four jobs it is doing is the form's to read
 * off the URL, which is why there is nothing here but the mount.
 */
export default function EditTitlePage() {
  return (
    <MaintainerLayout>
      <MovieForm />
    </MaintainerLayout>
  );
}
