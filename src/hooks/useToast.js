import { useContext } from 'react';
import { ToastContext } from '../app/ToastContext.js';
export const useToast = () => useContext(ToastContext);
