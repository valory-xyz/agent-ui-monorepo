import { fireEvent } from '@testing-library/react';

export const closeAlert = () => {
  const closeButton = document.querySelector('.ant-alert-close-icon');
  if (!closeButton) throw new Error('Expected alert close button to be present');
  fireEvent.click(closeButton);
};
