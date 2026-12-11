import { Navigate, useParams } from 'react-router';

/** /admin/cursos/:id/alumnado(/admitir) pasó a /admin/alumnado/:id(/invitar). */
export function OldStudentsRedirect() {
  const { courseId = '', '*': rest = '' } = useParams();
  const suffix = rest.startsWith('admitir') ? '/invitar' : '';
  return <Navigate to={`/admin/alumnado/${courseId}${suffix}`} replace />;
}
